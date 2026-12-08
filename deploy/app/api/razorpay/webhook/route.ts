import { NextResponse } from 'next/server';
import { webhookSignatureOk } from '@/lib/razorpay';
import { settlePayment } from '@/lib/orders';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Razorpay calls this for payment.captured, order.paid and payment.failed. It is the source of truth for payment status.
export async function POST(request: Request) {
  const body = await request.text();
  if (!webhookSignatureOk(body, request.headers.get('x-razorpay-signature'))) return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  const event = JSON.parse(body);
  const p = event?.payload?.payment?.entity;
  try {
    if ((event.event === 'payment.captured' || event.event === 'order.paid') && p?.order_id) {
      await settlePayment(p.order_id, p.id);
    } else if (event.event === 'payment.failed' && p?.order_id) {
      await supabaseAdmin().from('orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('razorpay_order_id', p.order_id).eq('status', 'pending');
    }
  } catch (e) {
    console.error('webhook', event?.event, e);
    return NextResponse.json({ error: 'retry' }, { status: 500 }); // Razorpay retries on non-2xx
  }
  return NextResponse.json({ ok: true });
}
