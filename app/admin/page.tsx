import Link from 'next/link';
import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { money } from '@/lib/data';

export const metadata = { title: 'Products | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await requireAdmin();
  const products = await prisma.products.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }], include: { variants: { orderBy: { sort: 'asc' } } } });
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <AdminNav at="products" />
        <div className="pg__top">
          <div><h1 className="pg__h">Products</h1><p className="pg__sub">Signed in as {user.email}</p></div>
          <div className="adm__acts">
            <Link className="btn btn--ink" href="/admin/products/new"><span>Add product</span></Link>
            <Link className="btn btn--line" href="/admin/password"><span>Change password</span></Link>
            <form action="/auth/signout" method="post"><button className="btn btn--line" type="submit"><span>Sign out</span></button></form>
          </div>
        </div>
        {!products.length && <p className="pg__empty">No products yet. Add the first one.</p>}
        <ul className="olist">
          {products.map((p) => (
            <li key={p.id} className="olist__i adm__row">
              {/* eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail */}
              <img className="adm__thumb" src={p.image_front || '/favicon.svg'} alt="" width={64} height={80} />
              <div>
                <div className="olist__top">
                  <Link href={`/admin/products/${p.id}`}><strong>{p.name}</strong></Link>
                  <span>{p.id}</span>
                  {!p.active && <span className="pill">Hidden</span>}
                  {!p.runway_photo && p.active && <span className="pill">Not on runway</span>}
                  <span className="olist__amt">{money(p.price_paise / 100)}</span>
                </div>
                <p className="olist__items">{p.variants.map((v) => `${v.size} ${v.stock}`).join(' · ') || 'No sizes'}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
