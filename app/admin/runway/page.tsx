import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import RunwayOrder from '@/components/RunwayOrder';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';

export const metadata = { title: 'Runway order | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function RunwayOrderPage() {
  await requireAdmin();
  const products = await prisma.products.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }], select: { id: true, name: true, runway_photo: true, active: true, price_paise: true } });
  // the live runway shows products that are live, priced and have a runway photo
  const onRunway = products.filter((p) => p.active && p.runway_photo && p.price_paise > 0);
  const off = products.filter((p) => !onRunway.includes(p));
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <AdminNav at="runway" />
        <h1 className="pg__h">Runway order</h1>
        <p className="pg__sub">The order the models walk the runway, from Look 01. Move them with the arrows, then save.</p>
        <RunwayOrder looks={onRunway.map((p) => ({ id: p.id, name: p.name, photo: p.runway_photo! }))} />
        {off.length > 0 && (
          <section className="pg__sec">
            <h2 className="pg__h2">Not on the runway</h2>
            <p className="pg__sub">Hidden, priced at ₹0, or without a runway photo. Edit the product to add it.</p>
            <ul className="olist">{off.map((p) => <li key={p.id} className="olist__i"><a href={`/admin/products/${p.id}`}>{p.name}</a></li>)}</ul>
          </section>
        )}
      </main>
    </>
  );
}
