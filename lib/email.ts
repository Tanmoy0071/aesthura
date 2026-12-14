import 'server-only';
import { supabaseAdmin } from './supabase/admin';
import { inrPaise as inr } from './money';
import { courierName } from './vichare';

// Emails to customers through Resend. Nothing is sent until RESEND_API_KEY is set and the sender's domain is verified there.
const FROM = () => process.env.EMAIL_FROM || 'Aesthura <orders@aesthura.in>';
// customers cannot open localhost, so emails sent while running on a computer link to the live site too
const SITE = () => (/^https:/.test(process.env.NEXT_PUBLIC_SITE_URL ?? '') ? process.env.NEXT_PUBLIC_SITE_URL! : 'https://www.aesthura.in').replace(/\/$/, '');
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Ship = { carrier: string | null; tracking_no: string | null; tracking_url: string | null; tracking_emailed_at: string | null };
export type MailOrder = {
  number: number; status: string; is_test: boolean; payment_mode: string; total_paise: number; paid_paise: number; customer_email: string | null; order_emailed_at: string | null;
  shipping_address: { full_name: string }; order_items: { name: string; size: string; qty: number; unit_price_paise: number }[]; shipments: Ship | Ship[] | null;
};
const shipment = (o: MailOrder) => (Array.isArray(o.shipments) ? o.shipments[0] : o.shipments) ?? null;

// `placed`: the first email, which confirms the order. Otherwise it only brings the tracking number.
export function orderEmail(o: MailOrder, placed: boolean) {
  const sh = shipment(o), tracking = sh?.tracking_no ? sh : null, due = o.payment_mode === 'cod' ? o.total_paise - o.paid_paise : 0, orders = `${SITE()}/orders`;
  const subject = `${o.is_test ? '[Test] ' : ''}${placed ? `Your Aesthura order #${o.number} is placed` : `Tracking number for your Aesthura order #${o.number}`}`;
  const title = placed ? 'Thank you for your order.' : 'Your tracking number is here.';
  const facts: [string, string][] = [['Order number', `#${o.number}`], ...(tracking ? [['Courier', courierName(tracking.carrier)], ['Tracking number', tracking.tracking_no!]] as [string, string][] : [])];
  const codCharge = o.payment_mode === 'cod' ? o.total_paise - o.order_items.reduce((a, i) => a + i.unit_price_paise * i.qty, 0) : 0;
  const money: [string, string][] = [...(codCharge > 0 ? [['COD charge', inr(codCharge)]] as [string, string][] : []), ['Shipping', 'Free'], ['Total', inr(o.total_paise)], ['Paid online', inr(o.paid_paise)], ...(due > 0 ? [['Pay on delivery', inr(due)]] as [string, string][] : [])];
  const note = tracking ? '' : 'We will email your tracking number once the courier is booked.';
  const help = 'You can also see your order on our Orders page. On another device, enter your order number and mobile number there.';
  const url = tracking?.tracking_url || orders, button = tracking?.tracking_url ? 'Track parcel' : 'See your order';

  const row = ([k, v]: [string, string]) => `<tr><td style="padding:6px 0;color:#6b6760">${esc(k)}</td><td align="right" style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`;
  const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e4e1dc;margin-top:20px;padding-top:14px;font-size:15px">${rows}</table>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f5f3f0;color:#151413;font-family:Arial,Helvetica,sans-serif;line-height:1.5"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff"><tr><td style="padding:30px 26px">
<p style="margin:0 0 26px;font-size:15px;font-weight:700;letter-spacing:3px">AESTHURA</p>
<h1 style="margin:0 0 10px;font-size:26px;line-height:1.2;font-weight:500">${esc(title)}</h1>
<p style="margin:0;font-size:15px">Hi ${esc(o.shipping_address.full_name)},${placed ? ' we have your order.' : ' your parcel is booked with the courier.'}</p>
${table(facts.map(row).join(''))}
<p style="margin:22px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#151413;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 24px">${button}</a></p>
${note ? `<p style="margin:18px 0 0;font-size:14px;color:#6b6760">${note}</p>` : ''}
${table(o.order_items.map((i) => row([`${i.name}, size ${i.size} × ${i.qty}`, inr(i.unit_price_paise * i.qty)])).join('') + money.map(row).join(''))}
<p style="margin:22px 0 0;font-size:13px;color:#6b6760">${help} <a href="${esc(orders)}" style="color:#151413">${esc(orders)}</a></p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [title, '', ...facts.map(([k, v]) => `${k}: ${v}`), ...(tracking?.tracking_url ? [`Track parcel: ${tracking.tracking_url}`] : []), ...(note ? [note] : []), '',
    ...o.order_items.map((i) => `${i.name}, size ${i.size} x ${i.qty}: ${inr(i.unit_price_paise * i.qty)}`), ...money.map(([k, v]) => `${k}: ${v}`), '', help, orders].join('\n');
  return { subject, html, text };
}

async function send(to: string, mail: { subject: string; html: string; text: string }, key: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: FROM(), to: [to], ...mail, ...(process.env.EMAIL_REPLY_TO && { reply_to: process.env.EMAIL_REPLY_TO }) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

// Sends whatever the customer has not been told yet: the order number, the tracking number, or both in one email.
// Called after payment and after the courier is booked; safe to call twice. `again` is the admin's button and always sends.
export async function emailCustomer(orderId: string, again = false): Promise<{ ok: boolean; message: string }> {
  if (!process.env.RESEND_API_KEY) return { ok: false, message: 'Emails are not set up yet: RESEND_API_KEY is missing.' };
  const db = supabaseAdmin();
  const { data, error } = await db.from('orders')
    .select('number,status,is_test,payment_mode,total_paise,paid_paise,customer_email,order_emailed_at,shipping_address,order_items(name,size,qty,unit_price_paise),shipments(carrier,tracking_no,tracking_url,tracking_emailed_at)').eq('id', orderId).single();
  if (error) throw new Error(error.message);
  const o = data as unknown as MailOrder, sh = shipment(o);
  if (!o.customer_email) return { ok: false, message: 'This order has no email address.' };
  if (!['paid', 'cod_confirmed', 'fulfilled'].includes(o.status)) return { ok: false, message: 'Only paid orders are emailed.' };

  // mark it sent before sending, so two requests at once cannot both send; undone below if it fails
  const now = new Date().toISOString();
  const claim = async (table: 'orders' | 'shipments', column: string, id: string) => {
    const q = db.from(table).update({ [column]: now }).eq(id, orderId);
    const { data: got, error: e } = await (again ? q : q.is(column, null)).select('id');
    if (e) throw new Error(e.message);
    return got.length > 0;
  };
  const placed = await claim('orders', 'order_emailed_at', 'id');
  const tracked = sh?.tracking_no ? await claim('shipments', 'tracking_emailed_at', 'order_id') : false;
  if (!placed && !tracked) return { ok: true, message: 'Already sent.' };
  try {
    await send(o.customer_email, orderEmail(o, placed && !(again && o.order_emailed_at && tracked)), `${orderId}-${placed ? 'order' : ''}${tracked ? 'tracking' : ''}${again ? now : ''}`);
    return { ok: true, message: `Sent to ${o.customer_email}.` };
  } catch (e) {
    if (placed) await db.from('orders').update({ order_emailed_at: o.order_emailed_at }).eq('id', orderId).eq('order_emailed_at', now);
    if (tracked) await db.from('shipments').update({ tracking_emailed_at: sh!.tracking_emailed_at }).eq('order_id', orderId).eq('tracking_emailed_at', now);
    console.error('customer email', o.number, e);
    return { ok: false, message: 'The email could not be sent. Please try again.' };
  }
}
