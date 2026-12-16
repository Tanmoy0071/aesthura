'use client';
import { useActionState, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { photoUploadLink, saveProduct } from '@/app/admin/actions';

type P = {
  id: string; name: string; price: string; copy: string; styled: string; aura: string; is_new: boolean; active: boolean;
  sort: string; sizes: string; images: string[]; runway_photo: string; chart: string; chart_note: string;
};

const PHOTOS = [
  ['runway_photo', 'Runway photo', 'Cut-out model, 900×1500 with a transparent background. Leave empty to keep it off the runway.'],
] as const;
const MAX_MB = 10;

// Any number of shop photos: uploaded straight to storage from the browser, then saved in this order with the product.
function Photos({ photos, setPhotos, productId, onBusy }: { photos: string[]; setPhotos: (f: (p: string[]) => string[]) => void; productId: () => string; onBusy: (b: boolean) => void }) {
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const move = (i: number, d: number) => setPhotos((p) => { const q = [...p]; [q[i], q[i + d]] = [q[i + d], q[i]]; return q; });
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])]; e.target.value = '';
    if (!files.length) return;
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    const failed: string[] = [];
    setErr(''); onBusy(true);
    for (const [k, f] of files.entries()) {
      setMsg(`Uploading ${k + 1} of ${files.length}`);
      if (f.size > MAX_MB * 1024 * 1024) { failed.push(`${f.name} is over ${MAX_MB} MB`); continue; }
      const link = await photoUploadLink(productId(), f.type).catch(() => ({ error: 'Could not start the upload.' }));
      if ('error' in link) { failed.push(`${f.name}: ${link.error}`); continue; }
      const { error } = await supabase.storage.from('products').uploadToSignedUrl(link.path, link.token, f, { contentType: f.type });
      if (error) { failed.push(`${f.name}: ${error.message}`); continue; }
      setPhotos((p) => [...p, link.url]);
    }
    setMsg(''); onBusy(false);
    if (failed.length) setErr(`Not uploaded: ${failed.join('; ')}`);
  }
  return (
    <div className="field field--4">
      <span className="field__l">Photos</span>
      {photos.length > 0 && (
        <ul className="adm__photos">
          {photos.map((u, i) => (
            <li key={u}>
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
              <img src={u} alt={`Photo ${i + 1}`} width={96} height={120} />
              {i === 0 && <span className="pill">Main</span>}
              <input type="hidden" name="images" value={u} />
              <div className="adm__photo-acts">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} left`}>←</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} aria-label={`Move photo ${i + 1} right`}>→</button>
                <button type="button" onClick={() => setPhotos((p) => p.filter((x) => x !== u))} aria-label={`Remove photo ${i + 1}`}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={upload} disabled={!!msg} aria-label="Add photos" />
      <span className="field__h">{msg || `Add as many as you like, up to ${MAX_MB} MB each. The first is the main photo in the shop, bag and emails. Use the arrows to reorder.`}</span>
      {err && <p className="form__msg form__msg--err" role="alert">{err}</p>}
    </div>
  );
}

export default function ProductForm({ product }: { product: P | null }) {
  const [state, run, pending] = useActionState(saveProduct, undefined);
  // kept outside the form so photos already uploaded survive a failed save
  const [photos, setPhotos] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const productId = () => String(new FormData(form.current ?? undefined).get('id') || '').trim().toLowerCase();
  // after a failed save, show what was typed rather than the stored values
  const v = (k: keyof P) => state?.values?.[k] ?? (product ? String(product[k]) : '');
  const on = (k: 'is_new' | 'active') => (state?.values ? state.values[k] === 'on' : product ? product[k] : k === 'active');
  return (
    <form ref={form} className="form form--grid adm__form" action={run} key={JSON.stringify(state?.values ?? null)}>
      <input type="hidden" name="is_new_product" value={product ? '0' : '1'} />
      <label className="field field--2">
        <span className="field__l">ID</span>
        <input name="id" defaultValue={v('id')} readOnly={!!product} required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        <span className="field__h">{product ? 'Fixed once created.' : 'Lowercase and dashes, like black-mesh-tee. Used in links and orders.'}</span>
      </label>
      <label className="field field--2"><span className="field__l">Name</span><input name="name" defaultValue={v('name')} required /></label>
      <label className="field field--1"><span className="field__l">Price <em>(₹)</em></span><input name="price" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={v('price')} required /><span className="field__h">0 makes a test product, hidden on the live site.</span></label>
      <label className="field field--2">
        <span className="field__l">Sizes and stock</span>
        <input name="sizes" defaultValue={v('sizes') || 'S=0, M=0, L=0, XL=0'} required />
        <span className="field__h">Like S=10, M=5. Stock 0 shows as sold out.</span>
      </label>
      <label className="field field--1"><span className="field__l">Order</span><input name="sort" type="number" step="1" defaultValue={v('sort') || '0'} /><span className="field__h">Lower shows first.</span></label>
      <label className="field field--4"><span className="field__l">Description</span><textarea name="copy" rows={3} defaultValue={v('copy')} /></label>
      <label className="field field--3"><span className="field__l">Runway styling note</span><input name="styled" defaultValue={v('styled')} placeholder="Styled with light wash wide denim and white sneakers." /></label>
      <label className="field field--1"><span className="field__l">Runway glow</span><input name="aura" type="color" defaultValue={v('aura') || '#e7e4df'} /></label>
      <label className="field field--3">
        <span className="field__l">Size chart <em>(inches)</em></span>
        <textarea name="chart" rows={5} defaultValue={v('chart')} placeholder={'S: 37.0, 26.4\nM: 38.4, 27.6'} />
        <span className="field__h">One size per line: size, chest, length. Leave empty to use the standard Aesthura chart (S 37.0/26.4 to XXL 44.6/28.6).</span>
      </label>
      <label className="field field--1"><span className="field__l">Fit note</span><input name="chart_note" defaultValue={v('chart_note')} placeholder="Semi-compressed slim fit." /></label>
      <Photos photos={photos} setPhotos={setPhotos} productId={productId} onBusy={setUploading} />
      {PHOTOS.map(([k, label, hint]) => (
        <div key={k} className="field field--4 adm__photo">
          {product?.[k] && /* eslint-disable-next-line @next/next/no-img-element -- admin preview */ <img src={product[k]} alt="" width={72} height={90} />}
          <label className="field">
            <span className="field__l">{label}</span>
            <input type="hidden" name={`${k}_url`} value={product?.[k] ?? ''} />
            <input name={k} type="file" accept="image/*" />
            <span className="field__h">{hint}{product?.[k] ? ' Pick a file only to replace it.' : ''}</span>
          </label>
        </div>
      ))}
      <label className="adm__check field--2"><input type="checkbox" name="active" defaultChecked={on('active')} /> <span>Live in the shop</span></label>
      <label className="adm__check field--2"><input type="checkbox" name="is_new" defaultChecked={on('is_new')} /> <span>Show the New tag</span></label>
      {state?.error && <p className="form__msg form__msg--err field--4" role="alert">{state.error}</p>}
      <div className="field--4"><button className="btn btn--ink" type="submit" disabled={pending || uploading}><span>{pending ? 'Saving' : uploading ? 'Uploading photos' : 'Save product'}</span></button></div>
    </form>
  );
}
