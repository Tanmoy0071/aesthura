import Link from 'next/link';
import Header from '@/components/Header';
import { supabaseServer } from '@/lib/supabase/server';
import { inrPaise } from '@/lib/money';

export const metadata = { title: 'Order placed | Aesthura' };
export const dynamic = 'force-dynamic';

export default async function Success({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const supabase = await supabaseServer();
  const { data } = await supabase.from('orders').select('number,status,total_paise,paid_paise,payment_mode').eq('number', Number(order) || 0).maybeSingle();
  const paid = ['paid', 'cod_confirmed', 'fulfilled'].includes(data?.status);
  return (
    <>
      <Header home={false} />
      <main className="pg pg--narrow">
        <h1 className="pg__h">{paid ? 'Thank you, your order is placed.' : 'We are confirming your payment.'}</h1>
        {data && <p className="pg__sub">Order #{data.number} · {inrPaise(data.total_paise)}</p>}
        {data && data.status === 'cod_confirmed' && <p className="pg__alt">We received your {inrPaise(data.paid_paise)} COD charge. Please keep {inrPaise(data.total_paise - data.paid_paise)} ready to pay in cash on delivery. Shipping is free.</p>}
        <p className="pg__alt">{paid ? 'We will email you when it ships. You can follow it in your account.' : 'This usually takes a few seconds. Your account will show the order once Razorpay confirms it.'}</p>
        <p className="pg__alt"><Link className="btn btn--ink" href="/account"><span>View your orders</span></Link></p>
      </main>
    </>
  );
}
