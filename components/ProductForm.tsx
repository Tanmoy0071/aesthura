'use client';
import { useActionState } from 'react';
import { saveProduct } from '@/app/admin/actions';

type P = {
  id: string; name: string; price: string; copy: string; styled: string; aura: string; is_new: boolean; active: boolean;
  sort: string; sizes: string; photo_front: string; photo_back: string; runway_photo: string;
};

const PHOTOS = [
  ['photo_front', 'Front photo', 'Shop card, 4:5'],
  ['photo_back', 'Back photo', 'Shown on the Back toggle'],
  ['runway_photo', 'Runway photo', 'Cut-out model, 900×1500 with a transparent background. Leave empty to keep it off the runway.'],
] as const;

export default function ProductForm({ product }: { product: P | null }) {
  const [state, run, pending] = useActionState(saveProduct, undefined);
  // after a failed save, show what was typed rather than the stored values
  const v = (k: keyof P) => state?.values?.[k] ?? (product ? String(product[k]) : '');
  const on = (k: 'is_new' | 'active') => (state?.values ? state.values[k] === 'on' : product ? product[k] : k === 'active');
  return (
    <form className="form form--grid adm__form" action={run} key={JSON.stringify(state?.values ?? null)}>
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
      <div className="field--4"><button className="btn btn--ink" type="submit" disabled={pending}><span>{pending ? 'Saving' : 'Save product'}</span></button></div>
    </form>
  );
}
