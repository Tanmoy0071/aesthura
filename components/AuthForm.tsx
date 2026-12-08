'use client';
import { useActionState } from 'react';
import type { FormState } from '@/app/auth/actions';

type Field = { name: string; label: string; type?: string; autoComplete?: string; inputMode?: 'tel' | 'email' | 'text'; hint?: string };

export default function AuthForm({ action, fields, submit, next }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>; fields: Field[]; submit: string; next?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form className="form" action={run} noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {fields.map((f) => (
        <label key={f.name} className="field">
          <span className="field__l">{f.label}</span>
          <input name={f.name} type={f.type || 'text'} autoComplete={f.autoComplete} inputMode={f.inputMode} defaultValue={f.type === 'password' ? undefined : state?.values?.[f.name]} required />
          {f.hint && <span className="field__h">{f.hint}</span>}
        </label>
      ))}
      {state?.error && <p className="form__msg form__msg--err" role="alert">{state.error}</p>}
      {state?.ok && <p className="form__msg form__msg--ok" role="status">{state.ok}</p>}
      <button className="btn btn--ink btn--wide" type="submit" disabled={pending}><span>{pending ? 'Please wait' : submit}</span></button>
    </form>
  );
}
