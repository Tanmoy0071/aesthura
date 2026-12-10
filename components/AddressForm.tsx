'use client';
import { useActionState, useEffect, useRef } from 'react';
import { addAddress, type Address } from '@/app/account/actions';

export const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

export default function AddressForm({ onSaved, submit = 'Save address', defaults }: { onSaved?: (a: Address) => void; submit?: string; defaults?: { full_name?: string; phone?: string } }) {
  const [state, run, pending] = useActionState(addAddress, undefined);
  const form = useRef<HTMLFormElement>(null);
  const v = (k: string, d?: string) => state?.values?.[k] ?? d;
  useEffect(() => { if (state?.address) { form.current?.reset(); onSaved?.(state.address); } }, [state, onSaved]);
  return (
    <form ref={form} className="form form--grid" action={run} noValidate>
      <label className="field field--2"><span className="field__l">Full name</span><input name="full_name" autoComplete="name" defaultValue={v('full_name', defaults?.full_name)} required /></label>
      <label className="field field--2"><span className="field__l">Mobile number</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" defaultValue={v('phone', defaults?.phone)} required /></label>
      <label className="field field--4"><span className="field__l">House no., building, street</span><input name="line1" autoComplete="address-line1" defaultValue={v('line1')} required /></label>
      <label className="field field--4"><span className="field__l">Area, landmark <em>(optional)</em></span><input name="line2" autoComplete="address-line2" defaultValue={v('line2')} /></label>
      <label className="field field--2"><span className="field__l">City</span><input name="city" autoComplete="address-level2" defaultValue={v('city')} required /></label>
      <label className="field field--1"><span className="field__l">PIN code</span><input name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} defaultValue={v('pincode')} required /></label>
      <label className="field field--1"><span className="field__l">State</span>
        <select name="state" autoComplete="address-level1" required defaultValue={v('state', '')} key={v('state', '')}><option value="" disabled>Select</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
      <p className="field__l field--4">Please type the name and address in English.</p>
      <label className="check field--4"><input type="checkbox" name="is_default" /> <span>Make this my default address</span></label>
      {state?.error && <p className="form__msg form__msg--err field--4" role="alert">{state.error}</p>}
      <button className="btn btn--line field--4" type="submit" disabled={pending}><span>{pending ? 'Saving' : submit}</span></button>
    </form>
  );
}
