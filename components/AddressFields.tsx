import { STATES } from '@/lib/address';

// The fields of one address, inside the checkout form. `kind` tells them apart there and in the browser's autofill.
export default function AddressFields({ kind }: { kind: 'shipping' | 'billing' }) {
  const f = (name: string, auto: string) => ({ name: `${kind}_${name}`, autoComplete: `${kind} ${auto}` });
  return (
    <div className="form form--grid">
      <label className="field field--2"><span className="field__l">Full name</span><input {...f('full_name', 'name')} maxLength={80} required /></label>
      <label className="field field--2"><span className="field__l">Mobile number</span><input {...f('phone', 'tel-national')} type="tel" inputMode="tel" maxLength={20} required /></label>
      <label className="field field--4"><span className="field__l">House no., building, street</span><input {...f('line1', 'address-line1')} maxLength={120} required /></label>
      <label className="field field--4"><span className="field__l">Area, landmark <em>(optional)</em></span><input {...f('line2', 'address-line2')} maxLength={120} /></label>
      <label className="field field--2"><span className="field__l">City</span><input {...f('city', 'address-level2')} maxLength={60} required /></label>
      <label className="field field--1"><span className="field__l">PIN code</span><input {...f('pincode', 'postal-code')} inputMode="numeric" maxLength={6} required /></label>
      <label className="field field--1"><span className="field__l">State</span>
        <select {...f('state', 'address-level1')} required defaultValue=""><option value="" disabled>Select</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
      <p className="field__h field--4">Please type the name and address in English.</p>
    </div>
  );
}
