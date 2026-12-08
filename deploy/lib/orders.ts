import 'server-only';
import { supabaseAdmin } from './supabase/admin';
import { razorpay } from './razorpay';
import { createVichareShipment } from './vichare';

const TEE_WEIGHT_GRAMS = 250;

// Called from the checkout callback and the webhook. Safe to run twice for the same payment.
export async function settlePayment(rpOrderId: string, rpPaymentId: string) {
  const payment = await razorpay().payments.fetch(rpPaymentId);
  if (payment.order_id !== rpOrderId) throw new Error('payment does not belong to this order');
  if (payment.status !== 'captured') {
    // auto-capture may lag a moment behind; the webhook settles it once captured
    if (payment.status === 'authorized') return { state: 'processing' as const };
    throw new Error(`payment ${payment.status}`);
  }
  const db = supabaseAdmin();
  const { data, error } = await db.rpc('mark_order_paid', {
    p_razorpay_order_id: rpOrderId, p_payment_id: rpPaymentId, p_amount_paise: Number(payment.amount),
    p_method: payment.method ?? null, p_raw: payment as unknown as Record<string, unknown>,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (row?.newly_paid) await bookShipment(row.order_id);
  return { state: 'paid' as const, orderId: row?.order_id as string };
}

export async function bookShipment(orderId: string) {
  const db = supabaseAdmin();
  const { data: order } = await db.from('orders').select('number,total_paise,shipping_address,order_items(name,size,qty,unit_price_paise)').eq('id', orderId).single();
  if (!order) return;
  const items = order.order_items as { name: string; size: string; qty: number; unit_price_paise: number }[];
  const res = await createVichareShipment({
    orderNumber: order.number, amountPaise: order.total_paise, prepaid: true, address: order.shipping_address,
    items, weightGrams: TEE_WEIGHT_GRAMS * items.reduce((a, i) => a + i.qty, 0),
  });
  await db.from('shipments').update(res.ok
    ? { status: 'booked', awb: res.awb, tracking_url: res.trackingUrl ?? null, raw: res.raw as object, last_error: null, updated_at: new Date().toISOString() }
    : { last_error: res.error, raw: (res.raw ?? null) as object, updated_at: new Date().toISOString() }).eq('order_id', orderId);
}
