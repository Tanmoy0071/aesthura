import Header from '@/components/Header';
import AdminNav from '@/components/AdminNav';
import ShippingSwitch from '@/components/ShippingSwitch';
import { requireAdmin } from '@/lib/admin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { inrPaise as inr } from '@/lib/money';
import { when } from '@/lib/payments';

export const metadata = { title: 'Settings | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Settings() {
  await requireAdmin();
  const { data: s, error } = await supabaseAdmin().from('store_settings').select('*').single();
  if (error) throw new Error(error.message);
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <AdminNav at="settings" />
        <h1 className="pg__h">Settings</h1>
        <section className="pg__sec">
          <h2 className="pg__h2">Shipping charges <span className={`pill${s.shipping_enabled ? ' pill--paid' : ''}`}>{s.shipping_enabled ? 'On' : 'Off'}</span></h2>
          <p>{s.shipping_enabled
            ? `Customers pay ${inr(s.shipping_fee_paise)} shipping on orders below ${inr(s.free_shipping_from_paise)}.`
            : `Shipping is free on every order. When on, orders below ${inr(s.free_shipping_from_paise)} pay ${inr(s.shipping_fee_paise)}.`}</p>
          {s.updated_by && <p className="pg__alt">Last changed {when(s.updated_at)} by {s.updated_by}</p>}
          <div className="pg__alt"><ShippingSwitch enabled={s.shipping_enabled} /></div>
        </section>
      </main>
    </>
  );
}
