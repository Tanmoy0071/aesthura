import Header from '@/components/Header';
import Checkout from '@/components/Checkout';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { getCatalog } from '@/lib/catalog';
import type { Address } from '@/app/account/actions';

export const metadata = { title: 'Checkout | Aesthura' };
export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/checkout');
  const [{ data: profile }, { data: addresses }, { tees }] = await Promise.all([
    supabase.from('profiles').select('full_name,phone').eq('id', user.id).single(),
    supabase.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at'),
    getCatalog(),
  ]);
  const catalog = Object.fromEntries(Object.values(tees).map((t) => [t.id, { name: t.name, price: t.price, img: t.photos.front, out: t.out, codAdvance: t.codAdvance ?? null }]));
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <h1 className="pg__h">Checkout</h1>
        <Checkout addresses={(addresses as Address[]) ?? []} catalog={catalog} profile={{ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '' }} />
      </main>
    </>
  );
}
