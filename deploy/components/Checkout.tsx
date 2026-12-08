'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AddressForm from './AddressForm';
import { inr } from '@/lib/money';
import type { Address } from '@/app/account/actions';
import { startCheckout, verifyPayment, type CartLine } from '@/app/checkout/actions';

type Cat = Record<string, { name: string; price: number; img: string; out: string[] }>;
type Entry = { id: string; size: string; qty: number };
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void } } }

const KEY = 'aesthura-bag-v2';
const loadScript = () => new Promise<boolean>((res) => {
  if (window.Razorpay) return res(true);
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => res(true); s.onerror = () => res(false); document.body.append(s);
});

export default function Checkout({ addresses: initial, catalog, profile }: { addresses: Address[]; catalog: Cat; profile: { full_name: string; phone: string } }) {
  const router = useRouter();
  const [bag, setBag] = useState<Entry[] | null>(null);
  const [addresses, setAddresses] = useState(initial);
  const [shipId, setShipId] = useState(initial[0]?.id ?? '');
  const [same, setSame] = useState(true);
  const [billId, setBillId] = useState(initial[0]?.id ?? '');
  const [adding, setAdding] = useState(!initial.length);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    try { const raw = JSON.parse(localStorage.getItem(KEY) || '[]'); setBag(Array.isArray(raw) ? raw.filter((e: Entry) => catalog[e.id]) : []); }
    catch { setBag([]); }
  }, [catalog]);
  const save = (b: Entry[]) => { setBag(b); try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* ignore */ } };

  const sub = useMemo(() => (bag ?? []).reduce((a, e) => a + catalog[e.id].price * e.qty, 0), [bag, catalog]);
  const ship = sub >= 999 || sub === 0 ? 0 : 79;
  const soldOut = (bag ?? []).filter((e) => catalog[e.id].out.includes(e.size));

  const onSaved = useCallback((a: Address) => {
    setAddresses((xs) => [a, ...xs.filter((x) => x.id !== a.id)]);
    setShipId(a.id); if (same) setBillId(a.id); setAdding(false);
  }, [same]);

  async function pay() {
    setMsg('');
    if (!bag?.length) return setMsg('Your bag is empty.');
    if (soldOut.length) return setMsg('Remove the sold out items first.');
    if (!shipId) return setMsg('Add a delivery address.');
    const billing = same ? shipId : billId;
    if (!billing) return setMsg('Choose a billing address.');
    setBusy(true);
    const ok = await loadScript();
    if (!ok) { setBusy(false); return setMsg('Could not load Razorpay. Check your connection and try again.'); }
    const lines: CartLine[] = bag.map((e) => ({ teeId: e.id, size: e.size, qty: e.qty }));
    const r = await startCheckout(lines, shipId, billing);
    if (!r.ok) { setBusy(false); return setMsg(r.error); }
    const rzp = new window.Razorpay!({
      key: r.keyId, order_id: r.rpOrderId, amount: r.amount, currency: 'INR',
      name: 'Aesthura', description: `Order #${r.orderNumber}`, prefill: r.prefill, theme: { color: '#151413' },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        const v = await verifyPayment(resp.razorpay_order_id, resp.razorpay_payment_id, resp.razorpay_signature);
        if (v.ok) { save([]); router.push(`/checkout/success?order=${r.orderNumber}`); }
        else { setBusy(false); setMsg(v.error); }
      },
      modal: { ondismiss: () => { setBusy(false); setMsg('Payment was not completed. Your bag is still here.'); } },
    });
    rzp.on('payment.failed', (f) => setMsg(f.error?.description || 'The payment failed. Try again or use another method.'));
    rzp.open();
  }

  if (bag === null) return <p className="pg__empty">Loading your bag</p>;
  if (!bag.length) return <p className="pg__empty">Your bag is empty. <Link href="/">Back to the runway</Link></p>;

  const addrLabel = (a: Address) => `${a.full_name}, ${a.line1}${a.line2 ? `, ${a.line2}` : ''}, ${a.city}, ${a.state} ${a.pincode} · ${a.phone}`;
  return (
    <div className="co">
      <section className="co__main">
        <h2 className="pg__h2">Delivery address</h2>
        {addresses.length > 0 && (
          <fieldset className="radios"><legend className="sr">Delivery address</legend>
            {addresses.map((a) => (
              <label key={a.id} className="radio"><input type="radio" name="ship" checked={shipId === a.id} onChange={() => setShipId(a.id)} /><span>{addrLabel(a)}</span></label>
            ))}
          </fieldset>
        )}
        {adding ? <AddressForm onSaved={onSaved} submit="Save and use this address" defaults={profile} /> : <button className="lnk" type="button" onClick={() => setAdding(true)}>Add a new address</button>}

        <h2 className="pg__h2">Billing address</h2>
        <label className="check"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> <span>Same as delivery address</span></label>
        {!same && (
          <fieldset className="radios"><legend className="sr">Billing address</legend>
            {addresses.map((a) => (
              <label key={a.id} className="radio"><input type="radio" name="bill" checked={billId === a.id} onChange={() => setBillId(a.id)} /><span>{addrLabel(a)}</span></label>
            ))}
          </fieldset>
        )}
      </section>

      <aside className="co__sum" aria-labelledby="sum-h">
        <h2 id="sum-h" className="pg__h2">Your order</h2>
        <ul className="co__lines">
          {bag.map((e, i) => {
            const t = catalog[e.id], out = t.out.includes(e.size);
            return (
              <li key={`${e.id}-${e.size}`} className="co__line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.img} alt="" width={56} height={70} />
                <div><p className="co__n">{t.name}</p><p className="co__m">Size {e.size}{out && <strong className="co__out"> · Sold out</strong>}</p>
                  <div className="qty" role="group" aria-label={`Quantity of ${t.name}, size ${e.size}`}>
                    <button type="button" aria-label="One less" onClick={() => save(e.qty > 1 ? bag.map((x, j) => j === i ? { ...x, qty: x.qty - 1 } : x) : bag.filter((_, j) => j !== i))}>−</button>
                    <span>{e.qty}</span>
                    <button type="button" aria-label="One more" disabled={e.qty >= 20} onClick={() => save(bag.map((x, j) => j === i ? { ...x, qty: x.qty + 1 } : x))}>+</button>
                  </div>
                </div>
                <p className="co__p">{inr(t.price * e.qty)}</p>
              </li>
            );
          })}
        </ul>
        <dl className="co__tot">
          <div><dt>Subtotal</dt><dd>{inr(sub)}</dd></div>
          <div><dt>Shipping</dt><dd>{ship ? inr(ship) : 'Free'}</dd></div>
          <div className="co__grand"><dt>Total</dt><dd>{inr(sub + ship)}</dd></div>
        </dl>
        {ship > 0 && <p className="co__note">Free shipping on orders from ₹999.</p>}
        {msg && <p className="form__msg form__msg--err" role="alert">{msg}</p>}
        <button className="btn btn--ink btn--wide" type="button" onClick={pay} disabled={busy}><span>{busy ? 'Opening Razorpay' : `Pay ${inr(sub + ship)}`}</span></button>
        <p className="co__note">Payments are processed by Razorpay: UPI, cards, net banking and wallets.</p>
      </aside>
    </div>
  );
}
