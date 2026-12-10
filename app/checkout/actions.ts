'use server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { razorpay, checkoutSignatureOk } from '@/lib/razorpay';
import { findEarlierPayment, razorpayOrderFor, settlePayment, syncOrder } from '@/lib/orders';
import { isAdminEmail } from '@/lib/admin';
import { COD_ADVANCE } from '@/lib/payments';

export type CartLine = { teeId: string; size: string; qty: number };
export type PayMode = 'online' | 'cod';
export type StartResult =
  | { ok: true; done: true; orderNumber: number } // nothing to pay: a ₹0 order, or this bag is already paid for
  | { ok: true; done: false; keyId: string; rpOrderId: string; amount: number; orderNumber: number; prefill: { name: string; email: string; contact: string } }
  | { ok: false; error: string };

// checkoutId stays the same until the bag is paid for, so pressing Pay again continues the same order.
export async function startCheckout(lines: CartLine[], shippingId: string, billingId: string, mode: PayMode, checkoutId: string): Promise<StartResult> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  if (mode !== 'online' && mode !== 'cod') return { ok: false, error: 'Choose how to pay.' };
  if (typeof checkoutId !== 'string' || !/^[0-9a-f-]{36}$/.test(checkoutId)) return { ok: false, error: 'Please refresh the page and try again.' };
  if (!Array.isArray(lines) || !lines.length) return { ok: false, error: 'Your bag is empty.' };

  // map tee + size to variant ids from the database (never from the browser)
  const { data: vs } = await supabase.from('variants').select('id,size,product_id,products!inner(active,price_paise,cod_advance_paise)').eq('products.active', true);
  const items = lines.map((l) => ({ variant_id: vs?.find((v) => v.product_id === l.teeId && v.size === l.size)?.id, qty: Math.max(1, Math.min(20, Math.floor(l.qty))) }));
  if (items.some((i) => !i.variant_id)) return { ok: false, error: 'An item in your bag is no longer available. Please remove it.' };

  // ₹0 products and products with their own COD advance are for the owner to test with
  const product = (id?: string) => vs?.find((v) => v.id === id)?.products as unknown as { price_paise: number; cod_advance_paise: number | null } | undefined;
  const isTest = (id?: string) => product(id)?.price_paise === 0 || product(id)?.cod_advance_paise != null;
  if (items.some((i) => isTest(i.variant_id)) && !isAdminEmail(user.email)) return { ok: false, error: 'An item in your bag is not for sale. Please remove it.' };

  // check the keys before create_order, so a missing one does not leave an unpaid order behind
  let admin: ReturnType<typeof supabaseAdmin>;
  try { razorpay(); admin = supabaseAdmin(); }
  catch (e) { console.error('checkout is not configured', e); return { ok: false, error: 'Payments are unavailable right now. Please try again later.' }; }

  const key = `${process.env.RAZORPAY_KEY_ID!.startsWith('rzp_test_') ? 'test' : 'live'}:${checkoutId}`;
  const { data, error } = await supabase.rpc('create_order', { p_items: items, p_shipping_address: shippingId, p_billing_address: billingId, p_payment_mode: mode, p_checkout_key: key });
  if (error?.message.startsWith('cod needs')) return { ok: false, error: `Cash on delivery is for orders above ₹${error.message.match(/\d+/)?.[0] ?? COD_ADVANCE}.` };
  if (error) return { ok: false, error: error.message.startsWith('only ') ? `Sorry, ${error.message}.` : 'Could not create your order. Please try again.' };
  const order = Array.isArray(data) ? data[0] : data;

  if (!['pending', 'failed'].includes(order.status)) return { ok: true, done: true, orderNumber: order.order_number };

  if (order.payment_mode === 'free') {
    const { error: freeErr } = await admin.rpc('confirm_free_order', { p_order_id: order.order_id, p_by: user.email });
    if (freeErr) { console.error('free order failed', freeErr); return { ok: false, error: 'Could not place the test order. Please try again.' }; }
    return { ok: true, done: true, orderNumber: order.order_number };
  }

  try {
    const earlier = await findEarlierPayment(user.id, key, order.order_id);
    if (earlier?.state === 'paid') return { ok: true, done: true, orderNumber: earlier.number };
    if (earlier) return { ok: false, error: 'Your earlier payment is still being confirmed. Please wait a minute and do not pay again.' };
    const rpOrderId = await razorpayOrderFor(order);
    const { data: ship } = await supabase.from('addresses').select('full_name,phone').eq('id', shippingId).single();
    return {
      ok: true, done: false, keyId: process.env.RAZORPAY_KEY_ID!, rpOrderId, amount: order.pay_now_paise, orderNumber: order.order_number,
      prefill: { name: ship?.full_name ?? '', email: user.email ?? '', contact: ship?.phone ? `+91${ship.phone}` : '' },
    };
  } catch (e) {
    console.error('razorpay order failed', e);
    return { ok: false, error: 'Payments are unavailable right now. Please try again in a minute.' };
  }
}

// Saves a failed attempt straight away, so it shows in /admin/payments even without the webhook.
export async function recordFailedAttempt(orderNumber: number) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data } = await supabase.from('orders').select('razorpay_order_id').eq('number', Number(orderNumber) || 0).eq('user_id', user.id).maybeSingle();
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
