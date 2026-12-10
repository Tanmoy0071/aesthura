import 'server-only';

// Vichare Logistics customer API: books parcels and reads tracking. Settings are the VICHARE_* lines in .env.local.
// Their document shows the requests but not the replies, so replies are searched for an AWB or status and kept in full.
const BOOK_URL = 'https://api.vichareloginext.com/api/ClientApi/PacketBookingClientApi';
const TRACK_URL = 'https://api.vichareloginext.com/api/ClientApi/GetClientApiTracking';

export type ShipmentRequest = {
  orderNumber: number;
  amountPaise: number;
  codPaise: number; // to collect at the door; 0 when fully prepaid
  email: string | null;
  address: { full_name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string; country: string };
  items: { product_id: string; name: string; size: string; qty: number; unit_price_paise: number }[];
  weightGrams: number;
};
// sent: the request may have reached Vichare, so the parcel could exist even though we have no AWB
// awb is Vichare's own number; trackingNo is the courier's number (Xpressbees, Delhivery) that customers can track
export type ShipmentResult = { ok: true; awb: string; trackingNo: string | null; courier: string; raw: unknown } | { ok: false; sent: boolean; error: string; raw?: unknown };

// The courier's public tracking page for a tracking number, when we know its address
export function courierTrackingUrl(courier: string | null, no: string | null) {
  if (!no) return null;
  const n = encodeURIComponent(no);
  switch ((courier ?? '').toUpperCase()) {
    case 'XPRESSBEES': return `https://www.xpressbees.com/shipment/tracking?awbNo=${n}`;
    case 'DELHIVERY': return `https://www.delhivery.com/track-v2/package/${n}`;
    default: return null;
  }
}
export const courierName = (c: string | null) => ({ XPRESSBEES: 'Xpressbees', DELHIVERY: 'Delhivery', SHADOWFAX: 'Shadowfax' } as Record<string, string>)[(c ?? '').toUpperCase()] ?? c ?? 'Courier';

const STATE_CODE: Record<string, string> = {
  'Andaman and Nicobar Islands': 'AN', 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', Assam: 'AS', Bihar: 'BR', Chandigarh: 'CH', Chhattisgarh: 'CG',
  'Dadra and Nagar Haveli and Daman and Diu': 'DD', Delhi: 'DL', Goa: 'GA', Gujarat: 'GJ', Haryana: 'HR', 'Himachal Pradesh': 'HP', 'Jammu and Kashmir': 'JK',
  Jharkhand: 'JH', Karnataka: 'KA', Kerala: 'KL', Ladakh: 'LA', Lakshadweep: 'LD', 'Madhya Pradesh': 'MP', Maharashtra: 'MH', Manipur: 'MN', Meghalaya: 'ML',
  Mizoram: 'MZ', Nagaland: 'NL', Odisha: 'OD', Puducherry: 'PY', Punjab: 'PB', Rajasthan: 'RJ', Sikkim: 'SK', 'Tamil Nadu': 'TN', Telangana: 'TS', Tripura: 'TR',
  'Uttar Pradesh': 'UP', Uttarakhand: 'UK', 'West Bengal': 'WB',
};

const env = (k: string) => (process.env[`VICHARE_${k}`] ?? '').trim();
const LOGIN = ['CLIENT_TOKEN', 'USER_ID', 'PASSWORD', 'CLIENT_CODE'];
const BOOKING = ['PICKUP_POINT', 'SENDER_NAME', 'SENDER_PHONE', 'SENDER_ADDRESS', 'SENDER_CITY', 'SENDER_STATE', 'SENDER_PINCODE', 'VENDOR', 'SERVICE', 'BOX_CM'];
const missing = (keys: string[]) => keys.filter((k) => !env(k)).map((k) => `VICHARE_${k}`);
const login = () => ({ ClientToken: env('CLIENT_TOKEN'), UserID: env('USER_ID'), Password: env('PASSWORD'), ClientCode: env('CLIENT_CODE') });

// Today in India as 2025-09-26 and 26-Sep-2025, the two formats their document uses
function today() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(p.month) - 1];
  return { iso: `${p.year}-${p.month}-${p.day}`, text: `${p.day}-${mon}-${p.year}` };
}

// Looks through a reply of unknown shape for the first usable value whose name matches
function find(v: unknown, name: RegExp, ok: (s: string) => boolean): string | null {
  if (!v || typeof v !== 'object') return null;
  for (const [k, x] of Object.entries(v)) {
    if ((typeof x === 'string' || typeof x === 'number') && name.test(k.replace(/[^a-z]/gi, '')) && ok(String(x).trim())) return String(x).trim();
  }
  for (const x of Object.values(v)) { const hit = find(x, name, ok); if (hit) return hit; }
  return null;
}

// Vichare's error shape, seen on the tracking API: {"momentDetails":null,"message":"No Record Found","status":"ERROR"}
function refusal(raw: unknown) {
  const o = raw as { status?: unknown; message?: unknown } | null;
  return o && typeof o === 'object' && String(o.status).toUpperCase() === 'ERROR' ? String(o.message ?? 'no reason given').replace(/\s+/g, ' ').trim().slice(0, 600) : null;
}

// Vichare's database rejects characters outside plain ASCII ("Conversion of one or more characters from XML to target
// collation impossible"), so ₹, accents, curly quotes, dashes and other scripts are turned into plain text before booking.
export function plain(s: string) {
  return s.replace(/₹/g, 'Rs ').replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"').replace(/[‐‑‒–—―]/g, '-').replace(/[×✕]/g, 'x').replace(/…/g, '...')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}
const plainValues = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? plain(v) : v])) as T;

async function post(url: string, body: object) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20_000) });
  let text = await res.text();
  // never store our own login if the reply repeats it
  for (const secret of [env('PASSWORD'), env('CLIENT_TOKEN')]) if (secret) text = text.replaceAll(secret, '[hidden]');
  let raw: unknown = text.slice(0, 5000);
  try { raw = JSON.parse(text); if (typeof raw === 'string') raw = JSON.parse(raw); } catch { /* plain text reply */ }
  return { status: res.status, ok: res.ok, raw };
}

export async function createVichareShipment(req: ShipmentRequest): Promise<ShipmentResult> {
  const no = (error: string): ShipmentResult => ({ ok: false, sent: false, error });
  const gaps = missing([...LOGIN, ...BOOKING]);
  if (gaps.length) return no(`Vichare is not set up yet. Missing: ${gaps.join(', ')}`);
  const box = env('BOX_CM').split(/x/i).map((s) => Number(s.trim()));
  if (box.length !== 3 || box.some((n) => !(n > 0))) return no('VICHARE_BOX_CM must be length x width x height, like 30x25x5');
  const state = STATE_CODE[req.address.state];
  if (!state) return no(`No state code for "${req.address.state}"`);

  const date = today(), a = req.address, invoice = String(req.amountPaise / 100);
  const body = {
    ...login(),
    ShipmentType: 'Forward', RefNo: `AES-${req.orderNumber}`, BookingDate: date.text, PickupPoint: env('PICKUP_POINT'),
    Consignor: env('SENDER_NAME'), ConsignorContactPerson: env('SENDER_CONTACT') || env('SENDER_NAME'), ConsignorPhoneNo: env('SENDER_PHONE'),
    ConsignorAddress1: env('SENDER_ADDRESS'), ConsignorAddress2: env('SENDER_ADDRESS2'), ConsignorAddress3: '', ConsignorCountry: 'IN',
    ConsignorPinCode: env('SENDER_PINCODE'), ConsignorState: env('SENDER_STATE'), ConsignorCity: env('SENDER_CITY'), ConsignorEmailID: env('SENDER_EMAIL'),
    ConsignorKYCTypeName: env('SENDER_KYC_TYPE'), ConsignorKYCField: env('SENDER_KYC_NUMBER'),
    Consignee: a.full_name, ConsigneeContactPerson: a.full_name, ConsigneePhoneNo: a.phone, ConsigneeAddress1: a.line1, ConsigneeAddress2: a.line2 ?? '', ConsigneeAddress3: '',
    ConsigneeCountry: 'IN', ConsigneePinCode: a.pincode, ConsigneeState: state, ConsigneeCity: a.city, ConsigneeEmailID: req.email ?? '', ConsigneeKYCTypeName: '', ConsigneeKYCField: '',
    Unit: 'CM', PackageType: 'NONDOC',
    PaymentType: req.codPaise > 0 ? 'COD' : 'PREPAID', // as the Vichare portal shows them; COD amount is what the courier collects
    PaymentTypeAmount: String(req.codPaise / 100),
    Vendor: env('VENDOR'), Service: env('SERVICE'), IsInsurance: 'NO',
    BoxWeight: String(req.weightGrams / 1000), BoxLength: String(box[0]), BoxWidth: String(box[1]), BoxHeight: String(box[2]),
    InvoiceNo: `AES-${req.orderNumber}`, InvoiceDate: date.iso, InvoiceValue: invoice, EWayBillNo: '',
    ProductName: req.items.map((i) => `${i.name} (${i.size}) x ${i.qty}`).join(', '), ProductSKU: req.items.map((i) => `${i.product_id}-${i.size}`).join(', '),
    UnitPrice: req.items.length === 1 ? String(req.items[0].unit_price_paise / 100) : invoice, HSNCode: env('HSN_CODE'),
    OperationRemarks: '', AccountingRemarks: '',
  };
  try {
    const r = await post(BOOK_URL, { ...plainValues(body), ...login() }); // login sent exactly as set
    const awb = r.ok ? find(r.raw, /^awb(no|number|code)?$/i, (s) => /^[a-z0-9-]{4,40}$/i.test(s)) : null;
    // Vichare answers {"status":"ERROR","message":"..."} when it or the courier refuses, sometimes with an awbNo all the same:
    // {"awbNo":"89482","status":"ERROR","message":"... [ DELHIVERY ] ... insufficient balance. Package might have been partially saved."}
    // With an awbNo the order may exist in their portal, so it stays locked until an admin checks and retries; without one nothing was booked.
    const refused = refusal(r.raw);
    if (refused) return { ok: false, sent: !!awb, error: `Vichare refused the booking${awb ? ` (their order ${awb})` : ''}: ${refused}`, raw: r.raw };
    if (awb) return { ok: true, awb, trackingNo: find(r.raw, /^trackingno$/i, (s) => /^[a-z0-9-]{4,40}$/i.test(s)), courier: env('VENDOR').toUpperCase(), raw: r.raw };
    return { ok: false, sent: true, error: `Vichare replied (${r.status}) without an AWB number`, raw: r.raw };
  } catch (e) {
    return { ok: false, sent: true, error: `No clear reply from Vichare: ${e instanceof Error ? e.message : 'request failed'}` };
  }
}

export async function trackVichareShipment(awb: string): Promise<{ ok: true; status: string | null; raw: unknown } | { ok: false; error: string }> {
  const gaps = missing(LOGIN);
  if (gaps.length) return { ok: false, error: `Vichare is not set up yet. Missing: ${gaps.join(', ')}` };
  try {
    const r = await post(TRACK_URL, { ...login(), Awbno: awb });
    if (!r.ok) return { ok: false, error: `Vichare replied with an error (${r.status})` };
    const refused = refusal(r.raw);
    if (refused) return { ok: false, error: `Vichare says: ${refused}` };
    const text = (s: string) => s.length > 1 && s.length < 200 && !/^(success|successful|ok|true|false|error|fail|failed|\d+)$/i.test(s);
    return { ok: true, status: find(r.raw, /^(current|last|latest|shipment|tracking|delivery)status$/i, text) ?? find(r.raw, /^status(description)?$/i, text), raw: r.raw };
  } catch (e) {
    return { ok: false, error: `Could not reach Vichare: ${e instanceof Error ? e.message : 'request failed'}` };
  }
}
