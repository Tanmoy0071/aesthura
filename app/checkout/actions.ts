'use server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { razorpay, checkoutSignatureOk } from '@/lib/razorpay';
import { findEarlierPayment, razorpayOrderFor, settlePayment, syncOrder } from '@/lib/orders';
import { currentAdmin } from '@/lib/admin';
import { checkAddress, validEmail, type AddressInput } from '@/lib/address';
import { myOrderIds, rememberOrder } from '@/lib/my-orders';

export type CartLine = { teeId: string; size: string; qty: number };
export type PayMode = 'online' | 'cod';
export type Details = { email: string; shipping: AddressInput; billing: AddressInput | null }; // billing null: same as delivery
export type StartResult =
  | { ok: true; done: true; orderNumber: number } // nothing to pay: a ₹0 order, or this bag is already paid for
  | { ok: true; done: false; keyId: string; rpOrderId: string; amount: number; orderNumber: number; prefill: { name: string; email: string; contact: string } }
  | { ok: false; error: string };

// checkoutId stays the same until the bag is paid for, so pressing Pay again continues the same order.
export async function startCheckout(lines: CartLine[], details: Details, mode: PayMode, checkoutId: string): Promise<StartResult> {
  if (mode !== 'online' && mode !== 'cod') return { ok: false, error: 'Choose how to pay.' };
  if (typeof checkoutId !== 'string' || !/^[0-9a-f-]{36}$/.test(checkoutId)) return { ok: false, error: 'Please refresh the page and try again.' };
  if (!Array.isArray(lines) || !lines.length) return { ok: false, error: 'Your bag is empty.' };
  const email = String(details?.email ?? '').trim().toLowerCase();
  if (!validEmail(email)) return { ok: false, error: 'Enter your email address.' };
  const ship = checkAddress(details.shipping);
  if (ship.error !== undefined) return { ok: false, error: ship.error };
  const bill = details.billing ? checkAddress(details.billing) : ship;
  if (bill.error !== undefined) return { ok: false, error: `Billing address: ${bill.error}` };

  // check the keys first, so a missing one does not leave an unpaid order behind
  let db: ReturnType<typeof supabaseAdmin>;
  try { razorpay(); db = supabaseAdmin(); }
  catch (e) { console.error('checkout is not configured', e); return { ok: false, error: 'Payments are unavailable right now. Please try again later.' }; }

  // map tee + size to variant ids from the database (never from the browser)
  const { data: vs } = await db.from('variants').select('id,size,product_id,products!inner(active,price_paise,cod_advance_paise)').eq('products.active', true);
  const items = lines.map((l) => ({ variant_id: vs?.find((v) => v.product_id === l.teeId && v.size === l.size)?.id, qty: Math.max(1, Math.min(20, Math.floor(l.qty))) }));
  if (items.some((i) => !i.variant_id)) return { ok: false, error: 'An item in your bag is no longer available. Please remove it.' };

  // ₹0 products and products with their own COD charge are for the owner to test with, while signed in to /admin
  const product = (id?: string) => vs?.find((v) => v.id === id)?.products as unknown as { price_paise: number; cod_advance_paise: number | null } | undefined;
  const isTest = (id?: string) => product(id)?.price_paise === 0 || product(id)?.cod_advance_paise != null;
  const admin = items.some((i) => isTest(i.variant_id)) ? await currentAdmin() : null;
  if (items.some((i) => isTest(i.variant_id)) && !admin) return { ok: false, error: 'An item in your bag is not for sale. Please remove it.' };

  const key = `${process.env.RAZORPAY_KEY_ID!.startsWith('rzp_test_') ? 'test' : 'live'}:${checkoutId}`;
  const { data, error } = await db.rpc('place_order', { p_user_id: null, p_email: email, p_items: items, p_shipping: ship.address, p_billing: bill.address, p_payment_mode: mode, p_checkout_key: key });
  if (error) {
    if (error.message.startsWith('only ')) return { ok: false, error: `Sorry, ${error.message}.` };
    console.error('place order', error);
    return { ok: false, error: 'Could not create your order. Please try again.' };
  }
  const order = Array.isArray(data) ? data[0] : data;
  await rememberOrder(order.order_id); // it shows on /orders once it is paid

  if (!['pending', 'failed'].includes(order.status)) return { ok: true, done: true, orderNumber: order.order_number };

  if (order.payment_mode === 'free') {
    const { error: freeErr } = await db.rpc('confirm_free_order', { p_order_id: order.order_id, p_by: admin?.email });
    if (freeErr) { console.error('free order failed', freeErr); return { ok: false, error: 'Could not place the test order. Please try again.' }; }
    return { ok: true, done: true, orderNumber: order.order_number };
  }

  try {
    const earlier = await findEarlierPayment(key, order.order_id);
    if (earlier?.state === 'paid') { await rememberOrder(earlier.id); return { ok: true, done: true, orderNumber: earlier.number }; }
    if (earlier) return { ok: false, error: 'Your earlier payment is still being confirmed. Please wait a minute and do not pay again.' };
    const rpOrderId = await razorpayOrderFor(order);
    return {
      ok: true, done: false, keyId: process.env.RAZORPAY_KEY_ID!, rpOrderId, amount: order.pay_now_paise, orderNumber: order.order_number,
      prefill: { name: ship.address.full_name, email, contact: `+91${ship.address.phone}` },
    };
  } catch (e) {
    console.error('razorpay order failed', e);
    return { ok: false, error: 'Payments are unavailable right now. Please try again in a minute.' };
  }
}

// Saves a failed attempt straight away, so it shows in /admin/payments even without the webhook.
export async function recordFailedAttempt(orderNumber: number) {
  const ids = await myOrderIds();
  if (!ids.length) return;
  const { data } = await supabaseAdmin().from('orders').select('razorpay_order_id').eq('number', Number(orderNumber) || 0).in('id', ids).maybeSingle();
  if (data?.razorpay_order_id) await syncOrder(data.razorpay_order_id).catch((e) => console.error('record attempt', e));
}

export async function verifyPayment(rpOrderId: string, rpPaymentId: string, signature: string) {
  if (![rpOrderId, rpPaymentId, signature].every((v) => typeof v === 'string' && v)) return { ok: false as const, error: 'Payment details are missing.' };
  if (!checkoutSignatureOk(rpOrderId, rpPaymentId, signature)) return { ok: false as const, error: 'Payment could not be verified.' };
  try {
    const r = await settlePayment(rpOrderId, rpPaymentId);
    return { ok: true as const, state: r.state };
  } catch (e) {
    console.error('settle failed', e);
    return { ok: false as const, error: 'We could not confirm the payment yet. If money left your account, it will update here shortly.' };
  }
}
