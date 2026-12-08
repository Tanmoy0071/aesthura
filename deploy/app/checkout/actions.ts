'use server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { razorpay, checkoutSignatureOk } from '@/lib/razorpay';
import { settlePayment } from '@/lib/orders';

export type CartLine = { teeId: string; size: string; qty: number };
export type StartResult =
  | { ok: true; keyId: string; rpOrderId: string; amount: number; orderNumber: number; prefill: { name: string; email: string; contact: string } }
  | { ok: false; error: string };

export async function startCheckout(lines: CartLine[], shippingId: string, billingId: string): Promise<StartResult> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  if (!Array.isArray(lines) || !lines.length) return { ok: false, error: 'Your bag is empty.' };

  // map tee + size to variant ids from the database (never from the browser)
  const { data: vs } = await supabase.from('variants').select('id,size,product_id');
  const items = lines.map((l) => ({ variant_id: vs?.find((v) => v.product_id === l.teeId && v.size === l.size)?.id, qty: Math.max(1, Math.min(20, Math.floor(l.qty))) }));
  if (items.some((i) => !i.variant_id)) return { ok: false, error: 'An item in your bag is no longer available. Please remove it.' };

  const { data, error } = await supabase.rpc('create_order', { p_items: items, p_shipping_address: shippingId, p_billing_address: billingId });
  if (error) return { ok: false, error: error.message.startsWith('only ') ? `Sorry, ${error.message}.` : 'Could not create your order. Please try again.' };
  const order = Array.isArray(data) ? data[0] : data;

  try {
    const rp = await razorpay().orders.create({
      amount: order.total_paise, currency: 'INR', receipt: `AES-${order.order_number}`,
      notes: { order_id: order.order_id, order_number: String(order.order_number) },
    });
    const { error: upErr } = await supabaseAdmin().from('orders').update({ razorpay_order_id: rp.id, updated_at: new Date().toISOString() }).eq('id', order.order_id);
    if (upErr) throw new Error(upErr.message);
    const { data: ship } = await supabase.from('addresses').select('full_name,phone').eq('id', shippingId).single();
    return {
      ok: true, keyId: process.env.RAZORPAY_KEY_ID!, rpOrderId: rp.id, amount: order.total_paise, orderNumber: order.order_number,
      prefill: { name: ship?.full_name ?? '', email: user.email ?? '', contact: ship?.phone ? `+91${ship.phone}` : '' },
    };
  } catch (e) {
    console.error('razorpay order failed', e);
    return { ok: false, error: 'Payments are unavailable right now. Please try again in a minute.' };
  }
}

export async function verifyPayment(rpOrderId: string, rpPaymentId: string, signature: string) {
  if (!checkoutSignatureOk(rpOrderId, rpPaymentId, signature)) return { ok: false as const, error: 'Payment could not be verified.' };
  try {
    const r = await settlePayment(rpOrderId, rpPaymentId);
    return { ok: true as const, state: r.state };
  } catch (e) {
    console.error('settle failed', e);
    return { ok: false as const, error: 'We could not confirm the payment yet. If money left your account, it will update here shortly.' };
  }
}
