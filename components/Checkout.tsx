'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AddressFields from './AddressFields';
import { inr } from '@/lib/money';
import { checkAddress, validEmail, type AddressInput } from '@/lib/address';
import { COD_CHARGE } from '@/lib/payments';
import { startCheckout, verifyPayment, recordFailedAttempt, type CartLine, type PayMode } from '@/app/checkout/actions';

type Cat = Record<string, { name: string; price: number; img: string; out: string[]; codAdvance: number | null }>;
type Entry = { id: string; size: string; qty: number };
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void } } }

const KEY = 'aesthura-bag-v2', ID_KEY = 'aesthura-checkout-id';
// One ID per checkout, kept until the order is paid, so retries and other tabs continue the same order.
let memoryId = '';
const checkoutId = () => {
  try { const saved = localStorage.getItem(ID_KEY); if (saved) return saved; } catch { /* storage blocked */ }
  memoryId ||= crypto.randomUUID();
  try { localStorage.setItem(ID_KEY, memoryId); } catch { /* storage blocked */ }
  return memoryId;
};
const endCheckout = () => { memoryId = ''; try { localStorage.removeItem(ID_KEY); } catch { /* storage blocked */ } };
const loadScript = () => new Promise<boolean>((res) => {
  if (window.Razorpay) return res(true);
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => res(true); s.onerror = () => res(false); document.body.append(s);
});

// "shipping_city" -> city
const readAddress = (fd: FormData, kind: 'shipping' | 'billing') =>
  Object.fromEntries(['full_name', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'].map((k) => [k, String(fd.get(`${kind}_${k}`) ?? '')])) as AddressInput;

export default function Checkout({ catalog }: { catalog: Cat }) {
  const router = useRouter();
  const [bag, setBag] = useState<Entry[] | null>(null);
  const [same, setSame] = useState(true);
  const [mode, setMode] = useState<PayMode>('online');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    try { const raw = JSON.parse(localStorage.getItem(KEY) || '[]'); setBag(Array.isArray(raw) ? raw.filter((e: Entry) => catalog[e.id]) : []); }
    catch { setBag([]); }
  }, [catalog]);
  const save = (b: Entry[]) => { setBag(b); try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* ignore */ } };

  const sub = useMemo(() => (bag ?? []).reduce((a, e) => a + catalog[e.id].price * e.qty, 0), [bag, catalog]);
  // COD: a charge online now on top of the price, then the full price on delivery. Shipping is free.
  // A test product can carry its own COD charge; place_order in the database applies the same rules.
  const codCharge = useMemo(() => Math.min(COD_CHARGE, ...(bag ?? []).map((e) => catalog[e.id].codAdvance ?? COD_CHARGE)), [bag, catalog]);
  const payMode: PayMode = sub > 0 ? mode : 'online';
  const total = payMode === 'cod' ? sub + codCharge : sub;
  const now = payMode === 'cod' ? codCharge : total;
  const soldOut = (bag ?? []).filter((e) => catalog[e.id].out.includes(e.size));

  async function pay(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const fd = new FormData(ev.currentTarget);
    setMsg('');
    if (!bag?.length) return setMsg('Your bag is empty.');
    if (soldOut.length) return setMsg('Remove the sold out items first.');
    // the server checks all of this again
    const email = String(fd.get('email') ?? '').trim(), shipping = readAddress(fd, 'shipping'), billing = same ? null : readAddress(fd, 'billing');
    if (!validEmail(email)) return setMsg('Enter your email address.');
    const bad = checkAddress(shipping).error, badBill = billing && checkAddress(billing).error;
    if (bad) return setMsg(bad);
    if (badBill) return setMsg(`Billing address: ${badBill}`);
    setBusy(true);
    const ok = total === 0 || await loadScript();
    if (!ok) { setBusy(false); return setMsg('Could not load Razorpay. Check your connection and try again.'); }
    const lines: CartLine[] = bag.map((e) => ({ teeId: e.id, size: e.size, qty: e.qty }));
    const r = await startCheckout(lines, { email, shipping, billing }, payMode, checkoutId()).catch(() => ({ ok: false as const, error: 'Could not reach the server. Check your connection and try again.' }));
    if (!r.ok) { setBusy(false); return setMsg(r.error); }
    if (r.done) { save([]); endCheckout(); return router.push(`/checkout/success?order=${r.orderNumber}`); }
    if (!window.Razorpay) { setBusy(false); return setMsg('Prices have changed. Refresh the page and try again.'); }
    const rzp = new window.Razorpay({
      key: r.keyId, order_id: r.rpOrderId, amount: r.amount, currency: 'INR',
      name: 'Aesthura', description: payMode === 'cod' ? `Order #${r.orderNumber}, COD charge` : `Order #${r.orderNumber}`, prefill: r.prefill, theme: { color: '#151413' },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        const v = await verifyPayment(resp.razorpay_order_id, resp.razorpay_payment_id, resp.razorpay_signature)
          .catch(() => ({ ok: false as const, error: 'We could not confirm the payment yet. Check your orders before paying again.' }));
        if (v.ok) { save([]); endCheckout(); router.push(`/checkout/success?order=${r.orderNumber}`); }
        else { setBusy(false); setMsg(v.error); }
      },
      modal: { ondismiss: () => { setBusy(false); setMsg('Payment was not completed. Your bag is still here.'); } },
    });
    rzp.on('payment.failed', (f) => {
      setMsg(f.error?.description || 'The payment failed. Try again or use another method.');
      recordFailedAttempt(r.orderNumber).catch(() => { /* the webhook records it too */ });
    });
    rzp.open();
  }

  if (bag === null) return <p className="pg__empty">Loading your bag</p>;
  if (!bag.length) return <p className="pg__empty">Your bag is empty. <Link href="/">Back to the runway</Link></p>;

  return (
    <div className="co">
      <section className="co__main">
        <form id="details" onSubmit={pay} noValidate>
          <h2 className="pg__h2">Contact</h2>
          <label className="field"><span className="field__l">Email</span><input name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} required /></label>

          <h2 className="pg__h2">Delivery address</h2>
          <AddressFields kind="shipping" />

          <h2 className="pg__h2">Billing address</h2>
          <label className="check"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> <span>Same as delivery address</span></label>
          {!same && <AddressFields kind="billing" />}
        </form>

        {total > 0 && (
          <>
            <h2 className="pg__h2">Payment</h2>
            <fieldset className="radios"><legend className="sr">Payment</legend>
              <label className="radio"><input type="radio" name="mode" checked={payMode === 'online'} onChange={() => setMode('online')} />
                <span><strong>Pay online</strong><br />{inr(sub)} now by UPI, card, net banking or wallet.</span></label>
              <label className="radio"><input type="radio" name="mode" checked={payMode === 'cod'} onChange={() => setMode('cod')} />
                <span><strong>Cash on delivery</strong><br />{inr(codCharge)} COD charge online now, then {inr(sub)} in cash when it is delivered. {inr(sub + codCharge)} in all.</span></label>
            </fieldset>
          </>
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
          <div><dt>Shipping</dt><dd>Free</dd></div>
          {payMode === 'cod' && <div><dt>COD charge</dt><dd>{inr(codCharge)}</dd></div>}
          <div className="co__grand"><dt>Total</dt><dd>{inr(total)}</dd></div>
          {payMode === 'cod' && <><div><dt>Pay now online</dt><dd>{inr(now)}</dd></div><div><dt>Pay on delivery</dt><dd>{inr(total - now)}</dd></div></>}
        </dl>
        {msg && <p className="form__msg form__msg--err" role="alert">{msg}</p>}
        <button className="btn btn--ink btn--wide" type="submit" form="details" disabled={busy}><span>{total === 0 ? (busy ? 'Placing order' : 'Place ₹0 test order') : busy ? 'Opening Razorpay' : payMode === 'cod' ? `Pay ${inr(now)} COD charge` : `Pay ${inr(now)}`}</span></button>
        <p className="co__note">Payments are processed by Razorpay: UPI, cards, net banking and wallets.</p>
      </aside>
    </div>
  );
}
