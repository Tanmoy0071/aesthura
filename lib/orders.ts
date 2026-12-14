import 'server-only';
import { supabaseAdmin } from './supabase/admin';
import { razorpay } from './razorpay';
import { createVichareShipment, courierTrackingUrl } from './vichare';
import { emailCustomer } from './email';

const TEE_WEIGHT_GRAMS = 500; // one packed tee, as on the Vichare label (0.5 kg)

// Called from the checkout callback, the webhook and /admin/payments. Safe to run twice for the same payment.
export async function settlePayment(rpOrderId: string, rpPaymentId: string) {
  const fetchPayment = () => razorpay().payments.fetch(rpPaymentId, { 'expand[]': 'card' });
  let payment = await fetchPayment();
  if (payment.order_id !== rpOrderId) throw new Error('payment does not belong to this order');
  // auto-capture may lag a moment behind; the webhook settles it if it takes longer than this
  for (let i = 0; i < 3 && payment.status === 'authorized'; i++) { await new Promise((r) => setTimeout(r, 1500)); payment = await fetchPayment(); }
  if (payment.status !== 'captured') {
    if (payment.status === 'authorized') return { state: 'processing' as const };
    throw new Error(`payment ${payment.status}`);
  }
  const { data, error } = await supabaseAdmin().rpc('mark_order_paid', {
    p_razorpay_order_id: rpOrderId, p_payment_id: rpPaymentId, p_amount_paise: Number(payment.amount),
    p_method: payment.method ?? null, p_raw: payment as unknown as Record<string, unknown>,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  // the payment stands even if booking the courier fails; /admin/payments shows why and can book it later
  if (row?.newly_paid) {
    await bookShipment(row.order_id).catch((e) => console.error('book shipment', e));
    await emailCustomer(row.order_id).catch((e) => console.error('customer email', e)); // nothing left to send if booking already did
  }
  return { state: 'paid' as const, orderId: row?.order_id as string };
}

// Returns the Razorpay order for one of our orders, creating it only once. If two requests race, both get the one that was saved first.
export async function razorpayOrderFor(order: { order_id: string; order_number: number; pay_now_paise: number; payment_mode: string; razorpay_order_id: string | null }) {
  if (order.razorpay_order_id) return order.razorpay_order_id;
  const db = supabaseAdmin();
  const rp = await razorpay().orders.create({
    amount: order.pay_now_paise, currency: 'INR', receipt: `AES-${order.order_number}`, payment_capture: true,
    notes: { order_id: order.order_id, order_number: String(order.order_number), payment_mode: order.payment_mode },
  });
  const { error } = await db.from('orders').update({ razorpay_order_id: rp.id, is_test: process.env.RAZORPAY_KEY_ID!.startsWith('rzp_test_'), updated_at: new Date().toISOString() })
    .eq('id', order.order_id).is('razorpay_order_id', null);
  if (error) throw new Error(error.message);
  const { data, error: e } = await db.from('orders').select('razorpay_order_id').eq('id', order.order_id).single();
  if (e || !data.razorpay_order_id) throw new Error(e?.message ?? 'razorpay order not saved');
  return data.razorpay_order_id as string;
}

// Has this bag been paid for already, in an earlier try whose confirmation never reached us? Asks Razorpay and settles it if so.
export async function findEarlierPayment(checkoutKey: string, orderId: string) {
  const db = supabaseAdmin();
  const { data: cur, error } = await db.from('orders').select('items_hash').eq('id', orderId).single();
  if (error) throw new Error(error.message);
  const { data: tries, error: e } = await db.from('orders').select('id,number,razorpay_order_id').eq('checkout_key', checkoutKey).eq('items_hash', cur.items_hash)
    .in('status', ['pending', 'failed']).not('razorpay_order_id', 'is', null);
  if (e) throw new Error(e.message);
  for (const t of tries) {
    const { items } = await razorpay().orders.fetchPayments(t.razorpay_order_id);
    const paid = items.find((p) => p.status === 'captured') ?? items.find((p) => p.status === 'authorized');
    if (paid) return { id: t.id as string, number: t.number as number, state: (await settlePayment(t.razorpay_order_id, paid.id)).state };
  }
  return null;
}

// Copies every payment attempt Razorpay has for an order into the database, failed ones included, and settles a captured one.
export async function syncOrder(rpOrderId: string) {
  const db = supabaseAdmin();
  const { data: order, error } = await db.from('orders').select('id,payment_mode').eq('razorpay_order_id', rpOrderId).single();
  if (error) throw new Error(error.message);
  const { items } = await razorpay().orders.fetchPayments(rpOrderId);
  for (const p of items) {
    if (p.status === 'captured') { await settlePayment(rpOrderId, p.id); continue; }
    const full = await razorpay().payments.fetch(p.id, { 'expand[]': 'card' });
    const { error: e } = await db.rpc('record_payment', { p_order_id: order.id, p_kind: order.payment_mode === 'cod' ? 'advance' : 'full', p_raw: full as unknown as Record<string, unknown> });
    if (e) throw new Error(e.message);
  }
  if (items.length && items.every((p) => p.status === 'failed')) {
    const { error: e } = await db.from('orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id).eq('status', 'pending');
    if (e) throw new Error(e.message);
  }
  return items.length;
}

// Books the parcel once. booking_started_at is the lock: it stays set after any request that may have reached Vichare,
// so a second parcel is only possible when an admin has checked and says so (retry).
export async function bookShipment(orderId: string, retry = false): Promise<{ ok: boolean; message: string }> {
  const db = supabaseAdmin();
  const { data: order, error } = await db.from('orders').select('number,status,total_paise,paid_paise,is_test,customer_email,shipping_address,order_items(product_id,name,size,qty,unit_price_paise),shipments(booking_started_at)').eq('id', orderId).single();
  if (error) throw new Error(error.message);
  const save = async (fields: object) => {
    const { error: e } = await db.from('shipments').update({ ...fields, updated_at: new Date().toISOString() }).eq('order_id', orderId);
    if (e) throw new Error(e.message);
  };
  // test payments must never send a real courier
  if (order.is_test) { await save({ last_error: 'Test order: no courier booked' }); return { ok: false, message: 'This is a test order, so no courier is booked.' }; }
  if (!['paid', 'cod_confirmed'].includes(order.status)) return { ok: false, message: 'Only paid orders that are not delivered yet can be booked.' };

  const held = (order.shipments as unknown as { booking_started_at: string | null } | { booking_started_at: string | null }[] | null);
  const before = (Array.isArray(held) ? held[0] : held)?.booking_started_at ?? null;
  if (before && !retry) return { ok: false, message: 'A booking was already sent for this order.' };
  if (before && Date.now() - Date.parse(before) < 60_000) return { ok: false, message: 'A booking was sent less than a minute ago. Please wait for it.' };
  // take the lock; if someone else took it in the meantime, no row matches
  const claim = db.from('shipments').update({ booking_started_at: new Date().toISOString() }).eq('order_id', orderId).is('awb', null);
  const { data: got, error: e } = await (before ? claim.eq('booking_started_at', before) : claim.is('booking_started_at', null)).select('id');
  if (e) throw new Error(e.message);
  if (!got.length) return { ok: false, message: 'This order is already booked or being booked.' };

  const items = order.order_items as { product_id: string; name: string; size: string; qty: number; unit_price_paise: number }[];
  const res = await createVichareShipment({
    orderNumber: order.number, amountPaise: order.total_paise, codPaise: order.total_paise - order.paid_paise, email: order.customer_email, address: order.shipping_address,
    items, weightGrams: TEE_WEIGHT_GRAMS * items.reduce((a, x) => a + x.qty, 0),
  });
  if (res.ok) {
    await save({ status: 'booked', awb: res.awb, tracking_no: res.trackingNo, carrier: res.courier, tracking_url: courierTrackingUrl(res.courier, res.trackingNo), raw: res.raw, last_error: null });
    await emailCustomer(orderId).catch((e) => console.error('customer email', e));
    return { ok: true, message: `Booked. Vichare order ${res.awb}${res.trackingNo ? `, tracking number ${res.trackingNo}` : ''}` };
  }
  await save({ last_error: res.error, raw: res.raw ?? null, ...(!res.sent && { booking_started_at: before }) });
  return { ok: false, message: res.error };
}
