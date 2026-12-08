'use client';
import { useActionState } from 'react';
import { setShipping } from '@/app/admin/settings/actions';

export default function ShippingSwitch({ enabled }: { enabled: boolean }) {
  const [state, run, pending] = useActionState(setShipping, undefined);
  return (
    <form action={run} className="pay__check">
      <input type="hidden" name="enabled" value={enabled ? '0' : '1'} />
      <button className={`btn ${enabled ? 'btn--line' : 'btn--ink'}`} type="submit" disabled={pending}><span>{pending ? 'Saving' : enabled ? 'Turn shipping charges off' : 'Turn shipping charges on'}</span></button>
      {(state?.error || state?.ok) && <p className={`form__msg form__msg--${state.error ? 'err' : 'ok'}`} role="status">{state.error || state.ok}</p>}
    </form>
  );
}
