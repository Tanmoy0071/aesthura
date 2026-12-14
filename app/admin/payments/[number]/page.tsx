import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import { BookCourier, CheckRazorpay, CollectBalance, RefreshTracking, SendEmail } from '@/components/PaymentActions';
import { requireAdmin } from '@/lib/admin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { inrPaise as inr } from '@/lib/money';
import { courierName } from '@/lib/vichare';
import { KIND, METHOD, MODE, ORDER_STATUS, PAYMENT_STATUS, label, when } from '@/lib/payments';

export const metadata = { title: 'Payment details | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Addr = { full_name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string };
type Payment = {
  id: string; razorpay_payment_id: string | null; kind: string; status: string; method: string | null; method_detail: string | null; amount_paise: number; fee_paise: number | null; tax_paise: number | null;
  refunded_paise: number; email: string | null; contact: string | null; bank_reference: string | null; error: string | null; recorded_by: string | null; paid_at: string | null; created_at: string; updated_at: string; raw: unknown;
};
type Shipment = { status: string; carrier: string; awb: string | null; tracking_no: string | null; tracking_url: string | null; last_error: string | null; raw: unknown; booking_started_at: string | null; tracking_status: string | null; tracking_raw: unknown; tracked_at: string | null; tracking_emailed_at: string | null };

const Facts = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="pay__facts">{rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);
const address = (a: Addr) => <>{a.full_name}, {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.pincode}</>;

export default async function PaymentDetail({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const { number } = await params;
  if (!/^\d{1,15}$/.test(number)) notFound();
  const { data: o, error } = await supabaseAdmin().from('orders').select('*,order_items(*),payments(*),shipments(*)').eq('number', number).maybeSingle();
  if (error) throw new Error(error.message);
  if (!o) notFound();
  const payments = (o.payments as Payment[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ship: Shipment | null = Array.isArray(o.shipments) ? o.shipments[0] ?? null : o.shipments;
  const due = o.total_paise - o.paid_paise;
  const codCharge = o.total_paise - o.subtotal_paise - o.shipping_paise; // 0 for orders from before the ₹99 COD charge
  const received = payments.filter((p) => p.status === 'captured').reduce((a, p) => a + p.amount_paise, 0);

  return (
    <>
      <Header home={false} />
      <main className="pg">
        <AdminNav at="payments" />
        <p className="pg__alt"><Link href="/admin/payments">All payments</Link></p>
        <div className="pg__top">
          <div><h1 className="pg__h">Order #{o.number}</h1>
            <p className="pg__sub"><span className={`pill pill--${o.status}`}>{label(ORDER_STATUS, o.payment_mode !== 'cod' && o.status === 'fulfilled' ? 'paid' : o.status)}</span>{o.is_test && <span className="pill">Test, not real money</span>}</p></div>
          {o.razorpay_order_id && <CheckRazorpay number={o.number} />}
        </div>

        <dl className="pay__tot">
          <div><dt>Order total</dt><dd>{inr(o.total_paise)}</dd></div>
          <div><dt>Paid so far</dt><dd>{inr(o.paid_paise)}</dd></div>
          <div><dt>{o.payment_mode === 'cod' ? 'Due on delivery' : 'Still due'}</dt><dd>{inr(o.payment_mode === 'cod' && !o.paid_paise ? o.total_paise - o.pay_now_paise : due)}</dd></div>
        </dl>
        {received > o.total_paise && <p className="form__msg form__msg--err">Razorpay received {inr(received)} for a {inr(o.total_paise)} order. The customer may have paid twice; check before shipping and refund the extra in Razorpay.</p>}

        {o.status === 'cod_confirmed' && (
          <section className="pg__sec"><h2 className="pg__h2">Collect the balance</h2><CollectBalance number={o.number} due={inr(due)} /></section>
        )}

        <section className="pg__sec">
          <h2 className="pg__h2">Payments and attempts</h2>
          {!payments.length && <p className="pg__empty">No payment has been recorded for this order.</p>}
          {payments.map((p) => (
            <article key={p.id} className="pay__card">
              <div className="olist__top"><strong>{label(KIND, p.kind)}</strong><span className={`pill pill--${p.status === 'captured' ? 'paid' : p.status}`}>{label(PAYMENT_STATUS, p.status)}</span><span className="olist__amt">{inr(p.amount_paise)}</span></div>
              <Facts rows={[
                ['Method', label(METHOD, p.method)],
                [p.method === 'upi' ? 'UPI ID' : p.method === 'card' ? 'Card' : p.method === 'netbanking' ? 'Bank' : p.method === 'wallet' ? 'Wallet' : 'Details', p.method_detail],
                ['Paid or tried at', when(p.paid_at)],
                ['Razorpay payment ID', p.razorpay_payment_id && <code>{p.razorpay_payment_id}</code>],
                ['Bank reference', p.bank_reference && <code>{p.bank_reference}</code>],
                ['Razorpay fee', p.fee_paise !== null && `${inr(p.fee_paise)}${p.tax_paise ? `, including ${inr(p.tax_paise)} GST` : ''}`],
                ['You receive', p.fee_paise !== null && p.status === 'captured' && inr(p.amount_paise - p.fee_paise - p.refunded_paise)],
                ['Refunded', p.refunded_paise > 0 && inr(p.refunded_paise)],
                ['Payer email', p.email], ['Payer phone', p.contact],
                ['Why it failed', p.error],
                ['Recorded by', p.recorded_by],
                ['Last updated', when(p.updated_at)],
              ].map(([k, v]) => [k, v === false ? null : v] as [string, ReactNode])} />
              {p.raw != null && <details className="pay__raw"><summary>Full Razorpay record</summary><pre>{JSON.stringify(p.raw, null, 2)}</pre></details>}
            </article>
          ))}
        </section>

        {ship && (
          <section className="pg__sec">
            <h2 className="pg__h2">Courier</h2>
            <Facts rows={[
              ['Vichare order', ship.awb ? <code>{ship.awb}</code> : 'Not booked yet'],
              ['Courier', ship.tracking_no && courierName(ship.carrier)],
              ['Tracking number', ship.tracking_no && (ship.tracking_url
                ? <a href={ship.tracking_url} target="_blank" rel="noopener noreferrer"><code>{ship.tracking_no}</code></a> : <code>{ship.tracking_no}</code>)],
              ['Reference in Vichare', ship.booking_started_at && <code>AES-{o.number}</code>],
              ['Booking sent', ship.booking_started_at && when(ship.booking_started_at)],
              ['Latest tracking', ship.tracking_status], ['Tracking checked', ship.tracked_at && when(ship.tracked_at)],
              ['Problem', ship.last_error],
            ]} />
            {!ship.awb && ship.booking_started_at && <p className="form__msg form__msg--err">A booking was sent but no AWB came back. Look for AES-{o.number} in the Vichare dashboard. If it is there, save its AWB below.</p>}
            {ship.awb ? <div className="pg__alt"><RefreshTracking number={o.number} /></div>
              : !o.is_test && ['paid', 'cod_confirmed'].includes(o.status) && <div className="pg__alt"><BookCourier number={o.number} retry={!!ship.booking_started_at} /></div>}
            {ship.raw != null && <details className="pay__raw"><summary>Full booking reply</summary><pre>{JSON.stringify(ship.raw, null, 2)}</pre></details>}
            {ship.tracking_raw != null && <details className="pay__raw"><summary>Full tracking reply</summary><pre>{JSON.stringify(ship.tracking_raw, null, 2)}</pre></details>}
          </section>
        )}

        <section className="pg__sec">
          <h2 className="pg__h2">Items</h2>
          <div className="pay__scroll"><table className="pay__t">
            <thead><tr><th>Item</th><th>Size</th><th className="num">Price</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead>
            <tbody>{(o.order_items as { id: string; name: string; size: string; unit_price_paise: number; qty: number }[]).map((i) => (
              <tr key={i.id}><td>{i.name}</td><td>{i.size}</td><td className="num">{inr(i.unit_price_paise)}</td><td className="num">{i.qty}</td><td className="num">{inr(i.unit_price_paise * i.qty)}</td></tr>
            ))}</tbody>
            <tfoot>
              <tr><td colSpan={4}>Subtotal</td><td className="num">{inr(o.subtotal_paise)}</td></tr>
              <tr><td colSpan={4}>Shipping</td><td className="num">{o.shipping_paise ? inr(o.shipping_paise) : 'Free'}</td></tr>
              {codCharge > 0 && <tr><td colSpan={4}>COD charge, paid online</td><td className="num">{inr(codCharge)}</td></tr>}
              <tr><td colSpan={4}><strong>Total</strong></td><td className="num"><strong>{inr(o.total_paise)}</strong></td></tr>
            </tfoot>
          </table></div>
        </section>

        <section className="pg__sec">
          <h2 className="pg__h2">Order and customer</h2>
          <Facts rows={[
            ['How they chose to pay', o.payment_mode === 'online' ? 'Full amount online' : label(MODE, o.payment_mode)],
            ['Due online at checkout', inr(o.pay_now_paise)],
            ['Order placed', when(o.created_at)],
            [o.payment_mode === 'cod' ? 'Online part confirmed' : 'Payment confirmed', when(o.paid_at)],
            ['Balance collected', o.payment_mode === 'cod' && when(o.cod_collected_at)],
            ['Razorpay order ID', o.razorpay_order_id ? <code>{o.razorpay_order_id}</code> : 'None'],
            ['Customer email', o.customer_email],
            ['Order number emailed', when(o.order_emailed_at)], ['Tracking number emailed', when(ship?.tracking_emailed_at)],
            ['Deliver to', address(o.shipping_address)],
            ['Bill to', address(o.billing_address)],
          ].map(([k, v]) => [k, v === false ? null : v] as [string, ReactNode])} />
          {['paid', 'cod_confirmed', 'fulfilled'].includes(o.status) && <div className="pg__alt"><SendEmail number={o.number} sent={!!o.order_emailed_at} /></div>}
        </section>
      </main>
    </>
  );
}
