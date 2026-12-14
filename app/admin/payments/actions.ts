'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { bookShipment, syncOrder } from '@/lib/orders';
import { emailCustomer } from '@/lib/email';
import { trackVichareShipment } from '@/lib/vichare';
import type { FormState } from '@/lib/forms';

const refresh = (n: number) => { revalidatePath('/admin/payments'); revalidatePath(`/admin/payments/${n}`); };

// Asks Razorpay for the latest on this order: missed payments, failed attempts, fees and refunds.
export async function checkRazorpay(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const number = Number(fd.get('number')) || 0;
  const { data } = await supabaseAdmin().from('orders').select('razorpay_order_id').eq('number', number).maybeSingle();
  if (!data?.razorpay_order_id) return { error: 'This order never reached Razorpay.' };
  try {
    const n = await syncOrder(data.razorpay_order_id);
    refresh(number);
    return { ok: n ? `Up to date. Razorpay has ${n} payment attempt${n === 1 ? '' : 's'} for this order.` : 'Up to date. Nobody has tried to pay for this order yet.' };
  } catch (e) {
    console.error('check razorpay', e);
    return { error: 'Could not update from Razorpay. Please try again.' };
  }
}

export async function collectBalance(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const number = Number(fd.get('number')) || 0;
  const db = supabaseAdmin();
  const { data } = await db.from('orders').select('id').eq('number', number).maybeSingle();
  if (!data) return { error: 'Order not found.' };
  const { error } = await db.rpc('collect_cod_balance', {
    p_order_id: data.id, p_method: String(fd.get('method') || ''), p_reference: String(fd.get('reference') || '').trim().slice(0, 100), p_by: admin.email,
  });
  if (error) { console.error('collect balance', error); return { error: 'Could not record it. The balance may already be collected.' }; }
  refresh(number);
  return { ok: 'Balance recorded.' };
}

const orderId = async (number: number) => (await supabaseAdmin().from('orders').select('id').eq('number', number).maybeSingle()).data?.id as string | undefined;

export async function bookCourier(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const number = Number(fd.get('number')) || 0, id = await orderId(number);
  if (!id) return { error: 'Order not found.' };
  try {
    const r = await bookShipment(id, fd.get('retry') === '1');
    refresh(number);
    return r.ok ? { ok: r.message } : { error: r.message };
  } catch (e) { console.error('book courier', e); return { error: 'Could not book the courier. Check the Vichare dashboard before trying again.' }; }
}

export async function sendEmail(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const number = Number(fd.get('number')) || 0, id = await orderId(number);
  if (!id) return { error: 'Order not found.' };
  try {
    const r = await emailCustomer(id, true);
    refresh(number);
    return r.ok ? { ok: r.message } : { error: r.message };
  } catch (e) { console.error('send email', e); return { error: 'Could not send the email. Please try again.' }; }
}

// For a parcel booked in Vichare's own dashboard, or whose reply we could not read
export async function saveAwb(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const number = Number(fd.get('number')) || 0, awb = String(fd.get('awb') || '').trim(), id = await orderId(number);
  if (!/^[A-Za-z0-9-]{4,40}$/.test(awb)) return { error: 'Enter the AWB number from Vichare.' };
  if (!id) return { error: 'Order not found.' };
  const { data, error } = await supabaseAdmin().from('shipments').update({ awb, status: 'booked', last_error: null, updated_at: new Date().toISOString() }).eq('order_id', id).is('awb', null).select('id');
  if (error || !data.length) { console.error('save awb', error); return { error: 'Could not save it. This order may already have an AWB.' }; }
  refresh(number);
  return { ok: 'AWB saved.' };
}

export async function refreshTracking(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const number = Number(fd.get('number')) || 0, id = await orderId(number), db = supabaseAdmin();
  if (!id) return { error: 'Order not found.' };
  const { data: sh } = await db.from('shipments').select('awb').eq('order_id', id).maybeSingle();
  if (!sh?.awb) return { error: 'This order has no AWB yet.' };
  const r = await trackVichareShipment(sh.awb);
  if (!r.ok) return { error: r.error };
  const { error } = await db.from('shipments').update({ tracking_status: r.status, tracking_raw: r.raw, tracked_at: new Date().toISOString() }).eq('order_id', id);
  if (error) { console.error('save tracking', error); return { error: 'Could not save the tracking update.' }; }
  refresh(number);
  return { ok: r.status ? `Latest status: ${r.status}` : 'Updated. See the full Vichare reply below.' };
}
