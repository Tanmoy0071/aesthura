import Link from 'next/link';
import Header from '@/components/Header';
import FindOrder from '@/components/FindOrder';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { myOrderIds } from '@/lib/my-orders';
import { inrPaise as inr } from '@/lib/money';
import { courierName } from '@/lib/vichare';

export const metadata = { title: 'Your orders | Aesthura', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Item = { id: string; product_id: string; name: string; size: string; qty: number; unit_price_paise: number };
type Ship = { status: string; carrier: string | null; tracking_no: string | null; tracking_url: string | null; tracking_status: string | null };
type Order = { id: string; number: number; status: string; payment_mode: string; total_paise: number; paid_paise: number; created_at: string; order_items: Item[]; shipments: Ship[] | Ship | null };

const STOPPED: Record<string, string> = { cancelled: 'Cancelled', refunded: 'Refunded' };
const PROBLEM: Record<string, string> = { failed: 'There was a problem with the delivery', returned: 'The parcel was returned to us' };

// No address, email or phone on this page: anyone holding the device can open it.
export default async function Orders() {
  const ids = await myOrderIds(), db = supabaseAdmin();
  let orders: Order[] = [];
  const photos: Record<string, string> = {};
  if (ids.length) {
    const { data, error } = await db.from('orders')
      .select('id,number,status,payment_mode,total_paise,paid_paise,created_at,order_items(id,product_id,name,size,qty,unit_price_paise),shipments(status,carrier,tracking_no,tracking_url,tracking_status)')
      .in('id', ids).not('status', 'in', '(pending,failed)').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    orders = data as Order[];
    const products = [...new Set(orders.flatMap((o) => o.order_items.map((i) => i.product_id)))];
    if (products.length) for (const p of (await db.from('products').select('id,image_front').in('id', products)).data ?? []) if (p.image_front) photos[p.id] = p.image_front;
  }
  return (
    <>
      <Header home={false} at="orders" />
      <main className="pg ord">
        <h1 className="pg__h">Your orders</h1>
        {!orders.length && <p className="pg__empty">No orders on this device yet. <Link href="/">Shop the runway</Link></p>}
        <ol className="ord__list">
          {orders.map((o) => {
            const sh = Array.isArray(o.shipments) ? o.shipments[0] : o.shipments;
            const at = o.status === 'fulfilled' || sh?.status === 'delivered' ? 2 : sh && sh.status !== 'pending' ? 1 : 0;
            const steps = ['Order placed', sh?.status === 'in_transit' ? 'On the way' : 'Courier booked', 'Delivered'];
            const note = STOPPED[o.status] ?? PROBLEM[sh?.status ?? ''];
            return (
              <li key={o.id} className="ord__i">
                <div className="olist__top"><strong>Order #{o.number}</strong><span>{new Date(o.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="olist__amt">{inr(o.total_paise)}</span></div>
                <ul className="co__lines">
                  {o.order_items.map((i) => (
                    <li key={i.id} className="co__line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {photos[i.product_id] ? <img src={photos[i.product_id]} alt="" width={56} height={70} /> : <span />}
                      <div><p className="co__n">{i.name}</p><p className="co__m">Size {i.size} · Quantity {i.qty}</p></div>
                      <p className="co__p">{inr(i.unit_price_paise * i.qty)}</p>
                    </li>
                  ))}
                </ul>
                {note ? <p className="form__msg form__msg--err">{note}</p> : (
                  <ol className="ord__steps" aria-label="Delivery progress">
                    {steps.map((s, n) => <li key={s} className={n <= at ? 'is-done' : undefined} aria-current={n === at ? 'step' : undefined}>{s}</li>)}
                  </ol>
                )}
                {o.status === 'cod_confirmed' && <p className="co__m">{inr(o.paid_paise)} paid online. Keep {inr(o.total_paise - o.paid_paise)} ready to pay on delivery.</p>}
                {at === 0 && !note && <p className="co__m">Your tracking link will show here once the courier is booked.</p>}
                {sh?.tracking_no && (
                  <div className="ord__track">
                    <p className="co__m">{courierName(sh.carrier)} tracking number {sh.tracking_no}{sh.tracking_status ? ` · ${sh.tracking_status}` : ''}</p>
                    {sh.tracking_url && <a className="btn btn--ink" href={sh.tracking_url} target="_blank" rel="noopener noreferrer"><span>Track parcel</span></a>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <section className="pg__sec" aria-labelledby="find-h">
          <h2 id="find-h" className="pg__h2">Ordered on another device?</h2>
          <FindOrder />
        </section>
      </main>
    </>
  );
}
