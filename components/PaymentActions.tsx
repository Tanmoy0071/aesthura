'use client';
import { useActionState } from 'react';
import { bookCourier, checkRazorpay, collectBalance, refreshTracking, saveAwb, sendEmail } from '@/app/admin/payments/actions';
import type { FormState } from '@/lib/forms';

const Msg = ({ s }: { s: FormState }) => (s?.error || s?.ok ? <p className={`form__msg form__msg--${s.error ? 'err' : 'ok'}`} role="status">{s.error || s.ok}</p> : null);

export function CheckRazorpay({ number }: { number: number }) {
  const [state, run, pending] = useActionState(checkRazorpay, undefined);
  return (
    <form action={run} className="pay__check">
      <input type="hidden" name="number" value={number} />
      <button className="btn btn--line" type="submit" disabled={pending}><span>{pending ? 'Checking' : 'Check with Razorpay'}</span></button>
      <Msg s={state} />
    </form>
  );
}

// One-row version for the payments list
export function QuickCollect({ number, due }: { number: number; due: string }) {
  const [state, run, pending] = useActionState(collectBalance, undefined);
  return (
    <form action={run} className="pay__quick" onSubmit={(e) => { if (!confirm(`Order #${number}: has the customer paid the remaining ${due}? This marks it delivered and fully paid, and cannot be undone here.`)) e.preventDefault(); }}>
      <input type="hidden" name="number" value={number} />
      <select name="method" aria-label={`How order ${number} paid the balance`} defaultValue="cash"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></select>
      <button type="submit" disabled={pending}>{pending ? 'Saving' : `Mark ${due} received`}</button>
      <Msg s={state} />
    </form>
  );
}

export function CollectBalance({ number, due }: { number: number; due: string }) {
  const [state, run, pending] = useActionState(collectBalance, undefined);
  return (
    <form action={run} className="form pay__collect">
      <input type="hidden" name="number" value={number} />
      <p>Record this once the customer has paid {due}. It also marks the order as delivered and cannot be undone here.</p>
      <label className="field"><span className="field__l">Received by</span>
        <select name="method" defaultValue="cash"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></select></label>
      <label className="field"><span className="field__l">Reference <em>(optional)</em></span><input name="reference" maxLength={100} placeholder="UPI reference or receipt number" /></label>
      <button className="btn btn--ink" type="submit" disabled={pending}><span>{pending ? 'Saving' : `Record ${due} received`}</span></button>
      <Msg s={state} />
    </form>
  );
}

export function BookCourier({ number, retry }: { number: number; retry: boolean }) {
  const [state, run, pending] = useActionState(bookCourier, undefined);
  const [awbState, runAwb, awbPending] = useActionState(saveAwb, undefined);
  return (
    <div className="form pay__collect">
      <form action={run} className="pay__check" onSubmit={(e) => {
        if (!confirm(retry ? `A booking for order #${number} was already sent. Have you checked the Vichare dashboard and found no parcel for AES-${number}? Booking again could create a second parcel.` : `Book a Vichare courier for order #${number}? This is a real booking.`)) e.preventDefault();
      }}>
        <input type="hidden" name="number" value={number} /><input type="hidden" name="retry" value={retry ? '1' : '0'} />
        <button className={`btn ${retry ? 'btn--line' : 'btn--ink'}`} type="submit" disabled={pending}><span>{pending ? 'Booking' : retry ? 'Not in Vichare, book again' : 'Book Vichare courier'}</span></button>
        <Msg s={state} />
      </form>
      <form action={runAwb} className="form">
        <input type="hidden" name="number" value={number} />
        <label className="field"><span className="field__l">Already booked in Vichare?</span><input name="awb" maxLength={40} placeholder="AWB number" required /></label>
        <button className="btn btn--line" type="submit" disabled={awbPending}><span>{awbPending ? 'Saving' : 'Save AWB'}</span></button>
        <Msg s={awbState} />
      </form>
    </div>
  );
}

export function SendEmail({ number, sent }: { number: number; sent: boolean }) {
  const [state, run, pending] = useActionState(sendEmail, undefined);
  return (
    <form action={run} className="pay__check">
      <input type="hidden" name="number" value={number} />
      <button className="btn btn--line" type="submit" disabled={pending}><span>{pending ? 'Sending' : sent ? 'Email the customer again' : 'Email the customer'}</span></button>
      <Msg s={state} />
    </form>
  );
}

export function RefreshTracking({ number }: { number: number }) {
  const [state, run, pending] = useActionState(refreshTracking, undefined);
  return (
    <form action={run} className="pay__check">
      <input type="hidden" name="number" value={number} />
      <button className="btn btn--line" type="submit" disabled={pending}><span>{pending ? 'Checking' : 'Update tracking'}</span></button>
      <Msg s={state} />
    </form>
  );
}
