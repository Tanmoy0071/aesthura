'use client';
import { useActionState } from 'react';
import { findOrder } from '@/app/orders/actions';

export default function FindOrder() {
  const [state, run, pending] = useActionState(findOrder, undefined);
  return (
    <form action={run} className="form ord__find" noValidate>
      <label className="field"><span className="field__l">Order number</span><input name="number" inputMode="numeric" autoComplete="off" maxLength={14} defaultValue={state?.values?.number} required /></label>
      <label className="field"><span className="field__l">Mobile number on the order</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} defaultValue={state?.values?.phone} required /></label>
      {state?.error && <p className="form__msg form__msg--err" role="alert">{state.error}</p>}
      <button className="btn btn--line" type="submit" disabled={pending}><span>{pending ? 'Looking' : 'Find order'}</span></button>
    </form>
  );
}
