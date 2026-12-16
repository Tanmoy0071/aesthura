'use client';
import { useState, useTransition } from 'react';
import { saveRunwayOrder } from '@/app/admin/actions';

type L = { id: string; name: string; photo: string };

export default function RunwayOrder({ looks: initial }: { looks: L[] }) {
  const [looks, setLooks] = useState(initial);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [pending, start] = useTransition();
  const changed = looks.some((l, i) => l.id !== initial[i]?.id);
  const move = (i: number, to: number) => {
    setMsg({});
    setLooks((xs) => { const q = [...xs]; const [x] = q.splice(i, 1); q.splice(to, 0, x); return q; });
  };
  if (!looks.length) return <p className="pg__empty">No models on the runway yet. Add a runway photo to a live product.</p>;
  return (
    <div className="ro">
      <ol className="ro__list">
        {looks.map((l, i) => (
          <li key={l.id} className="ro__i">
            <span className="ro__n">{String(i + 1).padStart(2, '0')}</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of the cut-out model */}
            <img src={l.photo} alt="" width={48} height={80} />
            <strong className="ro__name">{l.name}</strong>
            <span className="adm__photo-acts">
              <button type="button" onClick={() => move(i, 0)} disabled={i === 0} aria-label={`Move ${l.name} to first`}>⇈</button>
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${l.name} up`}>↑</button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === looks.length - 1} aria-label={`Move ${l.name} down`}>↓</button>
              <button type="button" onClick={() => move(i, looks.length - 1)} disabled={i === looks.length - 1} aria-label={`Move ${l.name} to last`}>⇊</button>
            </span>
          </li>
        ))}
      </ol>
      <div className="adm__acts">
        <button className="btn btn--ink" type="button" disabled={pending || !changed}
          onClick={() => start(async () => setMsg(await saveRunwayOrder(looks.map((l) => l.id))))}>
          <span>{pending ? 'Saving' : 'Save runway order'}</span>
        </button>
        {changed && <button className="btn btn--line" type="button" onClick={() => { setLooks(initial); setMsg({}); }}><span>Undo changes</span></button>}
      </div>
      {msg.ok && <p className="form__msg" role="status">{msg.ok}</p>}
      {msg.error && <p className="form__msg form__msg--err" role="alert">{msg.error}</p>}
    </div>
  );
}
