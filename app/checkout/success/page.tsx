import Link from 'next/link';
import Header from '@/components/Header';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { myOrderIds } from '@/lib/my-orders';
import { inrPaise } from '@/lib/money';

export const metadata = { title: 'Order placed | Aesthura', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Success({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams, ids = await myOrderIds();
  // only this device's own orders, whatever number is in the address bar
  const { data } = ids.length
    ? await supabaseAdmin().from('orders').select('number,status,total_paise,paid_paise').eq('number', Number(order) || 0).in('id', ids).maybeSingle()
    : { data: null };
  const paid = ['paid', 'cod_confirmed', 'fulfilled'].includes(data?.status);
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">{paid ? 'Thank you, your order is placed.' : 'We are confirming your payment.'}</h1>
        {data && <p className="pg__sub">Order #{data.number} · {inrPaise(data.total_paise)}</p>}
        {data?.status === 'cod_confirmed' && <p className="pg__alt">We received your {inrPaise(data.paid_paise)} COD charge. Please keep {inrPaise(data.total_paise - data.paid_paise)} ready to pay on delivery. Shipping is free.</p>}
        <p className="pg__alt">{paid ? `${process.env.RESEND_API_KEY ? 'We will email your order number and tracking number to you.' : 'Note down your order number.'} With the order number and your mobile number you can track this order from any device.` : 'This usually takes a few seconds. Your orders page will show the order once Razorpay confirms it.'}</p>
        <p className="pg__alt"><Link className="btn btn--ink" href="/orders"><span>Track your order</span></Link></p>
      </main>
    </>
  );
}
