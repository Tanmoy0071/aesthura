import Link from 'next/link';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import AddressForm from '@/components/AddressForm';
import { supabaseServer } from '@/lib/supabase/server';
import { inrPaise as inr } from '@/lib/money';
import { courierName } from '@/lib/vichare';
import { deleteAddress, makeDefault, type Address } from './actions';

export const metadata = { title: 'Your account | Aesthura' };
const STATUS: Record<string, string> = { pending: 'Awaiting payment', paid: 'Paid, preparing to ship', cod_confirmed: 'Cash on delivery, COD charge paid', failed: 'Payment failed', cancelled: 'Cancelled', fulfilled: 'Delivered', refunded: 'Refunded' };
const SHIP: Record<string, string> = { pending: 'Booking courier', booked: 'Courier booked', in_transit: 'On the way', delivered: 'Delivered', failed: 'Delivery problem', returned: 'Returned' };

type Order = { id: string; number: number; status: string; total_paise: number; paid_paise: number; created_at: string; order_items: { name: string; size: string; qty: number }[]; shipments: Ship[] | Ship | null };
type Ship = { status: string; awb: string | null; carrier: string | null; tracking_no: string | null; tracking_url: string | null };

export default async function Account() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/account');
  const [{ data: profile }, { data: addresses }, { data: orders }] = await Promise.all([
    supabase.from('profiles').select('full_name,phone').eq('id', user.id).single(),
    supabase.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at'),
    supabase.from('orders').select('id,number,status,total_paise,paid_paise,created_at,order_items(name,size,qty),shipments(status,awb,carrier,tracking_no,tracking_url)').neq('status', 'pending').order('created_at', { ascending: false }),
  ]);
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <div className="pg__top">
          <div><h1 className="pg__h">Hi {profile?.full_name?.split(' ')[0] || 'there'}</h1><p className="pg__sub">{user.email}{profile?.phone ? ` · ${profile.phone}` : ''}</p></div>
          <form action="/auth/signout" method="post"><button className="btn btn--line" type="submit"><span>Sign out</span></button></form>
        </div>

        <section className="pg__sec" aria-labelledby="o-h">
          <h2 id="o-h" className="pg__h2">Orders</h2>
          {!orders?.length && <p className="pg__empty">No orders yet. <Link href="/">Shop the runway</Link></p>}
          <ol className="olist">
            {(orders as Order[] | null)?.map((o) => {
              const sh = Array.isArray(o.shipments) ? o.shipments[0] : o.shipments;
              return (
                <li key={o.id} className="olist__i">
                  <div className="olist__top"><strong>Order #{o.number}</strong><span>{new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="olist__amt">{inr(o.total_paise)}</span></div>
                  <p className="olist__items">{o.order_items.map((i) => `${i.name} (${i.size}) × ${i.qty}`).join(', ')}</p>
                  <p className="olist__st"><span className={`pill pill--${o.status}`}>{STATUS[o.status] || o.status}</span>
                    {o.status === 'cod_confirmed' && <span className="pill">{inr(o.paid_paise)} paid, {inr(o.total_paise - o.paid_paise)} due on delivery</span>}
                    {sh && ['paid', 'cod_confirmed'].includes(o.status) && <span className="pill">{SHIP[sh.status] || sh.status}{sh.tracking_no ? ` · ${courierName(sh.carrier)} ${sh.tracking_no}` : ''}</span>}
                    {sh?.tracking_url && <a href={sh.tracking_url} target="_blank" rel="noopener noreferrer">Track parcel</a>}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="pg__sec" aria-labelledby="a-h">
          <h2 id="a-h" className="pg__h2">Addresses</h2>
          <ul className="alist">
            {(addresses as Address[] | null)?.map((a) => (
              <li key={a.id} className="alist__i">
                <p><strong>{a.full_name}</strong>{a.is_default && <span className="pill">Default</span>}</p>
                <p>{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</p>
                <p>{a.phone}</p>
                <div className="alist__act">
                  {!a.is_default && <form action={makeDefault}><input type="hidden" name="id" value={a.id} /><button className="lnk" type="submit">Make default</button></form>}
                  <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="lnk" type="submit">Remove</button></form>
                </div>
              </li>
            ))}
          </ul>
          <details className="addnew" open={!addresses?.length}>
            <summary>Add an address</summary>
            <AddressForm defaults={{ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '' }} />
          </details>
        </section>
        <p className="pg__alt"><Link href="/account/password">Change password</Link></p>
      </main>
    </>
  );
}
