import Link from 'next/link';
import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import { QuickCollect } from '@/components/PaymentActions';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { inrPaise as inr } from '@/lib/money';
import { KIND, METHOD, MODE, ORDER_STATUS, label, when } from '@/lib/payments';

export const metadata = { title: 'Payments | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

const PER_PAGE = 50;
const SHOW = { all: 'All', received: 'Fully paid', due: 'COD balance due', done: 'COD completed', cod: 'All COD', pending: 'Awaiting payment', failed: 'Failed' } as const;
type Show = keyof typeof SHOW;
type Row = {
  id: string; number: number; status: string; payment_mode: string; total_paise: number; paid_paise: number; is_test: boolean; created_at: string; customer_email: string | null;
  shipping_address: { full_name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string };
  payments: { kind: string; status: string; method: string | null; method_detail: string | null; created_at: string }[];
};
type Totals = { online: number; fees: number; cod: number; due: number; due_orders: number; failed: number };

export default async function Payments({ searchParams }: { searchParams: Promise<{ show?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const show: Show = sp.show && sp.show in SHOW ? (sp.show as Show) : 'all';
  const q = (sp.q ?? '').replace(/[^\w@.+-]/g, '').slice(0, 80);
  const page = Math.max(1, Math.trunc(Number(sp.page)) || 1);
  const testMode = !process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_');

  let query = supabaseAdmin().from('orders')
    .select('id,number,status,payment_mode,total_paise,paid_paise,is_test,created_at,customer_email,shipping_address,payments(kind,status,method,method_detail,created_at)', { count: 'exact' })
    .order('created_at', { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (show === 'received') query = query.in('status', ['paid', 'fulfilled']);
  if (show === 'due') query = query.eq('status', 'cod_confirmed');
  if (show === 'done') query = query.eq('payment_mode', 'cod').eq('status', 'fulfilled');
  if (show === 'cod') query = query.eq('payment_mode', 'cod');
  if (show === 'pending' || show === 'failed') query = query.eq('status', show);
  if (q) query = query.or([
    ...(/^\d{1,15}$/.test(q) ? [`number.eq.${q}`] : []),
    `customer_email.ilike."%${q}%"`, `razorpay_order_id.eq."${q}"`, `razorpay_payment_id.eq."${q}"`, `shipping_address->>phone.ilike."%${q}%"`, `shipping_address->>full_name.ilike."%${q}%"`,
  ].join(','));

  // test and live money are never added together
  const [{ data, count, error }, [t]] = await Promise.all([query, prisma.$queryRaw<Totals[]>`
    select
      (select coalesce(sum(p.amount_paise - p.refunded_paise), 0)::float8 from payments p join orders o on o.id = p.order_id where o.is_test = ${testMode} and p.razorpay_payment_id is not null and p.status in ('captured', 'refunded')) as online,
      (select coalesce(sum(p.fee_paise), 0)::float8 from payments p join orders o on o.id = p.order_id where o.is_test = ${testMode} and p.status in ('captured', 'refunded')) as fees,
      (select coalesce(sum(p.amount_paise), 0)::float8 from payments p join orders o on o.id = p.order_id where o.is_test = ${testMode} and p.kind = 'balance') as cod,
      (select coalesce(sum(total_paise - paid_paise), 0)::float8 from orders where is_test = ${testMode} and status = 'cod_confirmed') as due,
      (select count(*)::int from orders where is_test = ${testMode} and status = 'cod_confirmed') as due_orders,
      (select count(*)::int from payments p join orders o on o.id = p.order_id where o.is_test = ${testMode} and p.status = 'failed') as failed`]);
  if (error && error.code !== 'PGRST103') throw new Error(error.message); // PGRST103: page past the end
  const orders = (data ?? []) as unknown as Row[];
  const href = (o: { show?: string; page?: number }) => `/admin/payments?${new URLSearchParams({ show: o.show ?? show, ...(q && { q }), ...(o.page && o.page > 1 && { page: String(o.page) }) })}`;

  return (
    <>
      <Header home={false} />
      <main className="pg">
        <AdminNav at="payments" />
        <h1 className="pg__h">Payments</h1>
        <p className="pg__sub">{testMode ? 'Razorpay is in test mode. These totals are test payments, not real money.' : 'Totals for live payments. Test orders are left out.'}</p>

        <dl className="pay__tot">
          <div><dt>Received online</dt><dd>{inr(t.online)}</dd><dd className="pay__s">After {inr(t.fees)} Razorpay fees: {inr(t.online - t.fees)}</dd></div>
          <div><dt>Collected on delivery</dt><dd>{inr(t.cod)}</dd><dd className="pay__s">COD balances recorded</dd></div>
          <div><dt>Still to collect</dt><dd>{inr(t.due)}</dd><dd className="pay__s">{t.due_orders} COD order{t.due_orders === 1 ? '' : 's'}</dd></div>
          <div><dt>Failed attempts</dt><dd>{t.failed}</dd><dd className="pay__s">No money received</dd></div>
        </dl>

        <form className="pay__find" action="/admin/payments">
          <input type="hidden" name="show" value={show} />
          <label className="field"><span className="field__l">Find an order</span><input name="q" type="search" defaultValue={q} placeholder="Order number, name, phone, email or Razorpay ID" /></label>
          <button className="btn btn--line" type="submit"><span>Search</span></button>
        </form>
        <nav className="pay__tabs" aria-label="Filter payments">
          {(Object.keys(SHOW) as Show[]).map((k) => <Link key={k} href={href({ show: k })} aria-current={k === show ? 'page' : undefined}>{SHOW[k]}</Link>)}
        </nav>

        {!orders.length ? <p className="pg__empty">No orders match.</p> : (
          <div className="pay__scroll">
            <table className="pay__t">
              <thead><tr><th>Order</th><th>Customer</th><th>Delivery address</th><th>Payment method</th><th>Status</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Due</th></tr></thead>
              <tbody>
                {orders.map((o) => {
                  const ps = [...o.payments].sort((a, b) => b.created_at.localeCompare(a.created_at));
                  const good = ps.filter((p) => p.status === 'captured' || p.status === 'refunded');
                  const shown = good.length ? good : ps.slice(0, 1);
                  return (
                    <tr key={o.id}>
                      <td><Link href={`/admin/payments/${o.number}`}><strong>#{o.number}</strong></Link>{o.is_test && <span className="pill">Test</span>}<br /><small>{when(o.created_at)}</small></td>
                      <td>{o.shipping_address.full_name}<br /><small>{o.shipping_address.phone}<br />{o.customer_email}</small></td>
                      <td className="pay__addr">{o.shipping_address.line1}{o.shipping_address.line2 ? `, ${o.shipping_address.line2}` : ''}<br />{o.shipping_address.city}, {o.shipping_address.state} {o.shipping_address.pincode}</td>
                      <td>{o.payment_mode === 'cod' ? MODE.cod : o.payment_mode === 'free' ? MODE.free : 'Online'}
                        {shown.map((p, i) => <small key={i}><br />{o.payment_mode === 'cod' ? `${label(KIND, p.kind)}: ` : ''}{label(METHOD, p.method)}{p.method_detail ? `, ${p.method_detail}` : ''}</small>)}</td>
                      <td><span className={`pill pill--${o.status}`}>{label(ORDER_STATUS, o.payment_mode !== 'cod' && o.status === 'fulfilled' ? 'paid' : o.status)}</span>
                        {o.status === 'cod_confirmed' && <QuickCollect number={o.number} due={inr(o.total_paise - o.paid_paise)} />}</td>
                      <td className="num">{inr(o.total_paise)}</td><td className="num">{inr(o.paid_paise)}</td><td className="num">{inr(o.total_paise - o.paid_paise)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {(count ?? 0) > PER_PAGE && (
          <p className="pay__tabs">
            {page > 1 && <Link href={href({ page: page - 1 })}>Newer</Link>}
            <span>Page {page} of {Math.ceil((count ?? 0) / PER_PAGE)}</span>
            {page * PER_PAGE < (count ?? 0) && <Link href={href({ page: page + 1 })}>Older</Link>}
          </p>
        )}
      </main>
    </>
  );
}
