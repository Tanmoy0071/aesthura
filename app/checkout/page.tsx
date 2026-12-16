import Header from '@/components/Header';
import Checkout from '@/components/Checkout';
import { getCatalog } from '@/lib/catalog';

export const metadata = { title: 'Checkout | Aesthura' };
export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const { tees } = await getCatalog();
  const catalog = Object.fromEntries(Object.values(tees).map((t) => [t.id, { name: t.name, price: t.price, img: t.photos[0] ?? '', out: t.out, codAdvance: t.codAdvance ?? null }]));
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <h1 className="pg__h">Checkout</h1>
        <Checkout catalog={catalog} />
      </main>
    </>
  );
}
