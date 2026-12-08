import 'server-only';

// Vichare Logistics: books a shipment for a paid order.
// Set VICHARE_API_URL and VICHARE_API_TOKEN, then match the payload and response fields to Vichare's API docs.
export type ShipmentRequest = {
  orderNumber: number;
  amountPaise: number;
  prepaid: true;
  address: { full_name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string; country: string };
  items: { name: string; size: string; qty: number; unit_price_paise: number }[];
  weightGrams: number;
};
export type ShipmentResult = { ok: true; awb: string; trackingUrl?: string; raw: unknown } | { ok: false; error: string; raw?: unknown };

export async function createVichareShipment(req: ShipmentRequest): Promise<ShipmentResult> {
  const url = process.env.VICHARE_API_URL, token = process.env.VICHARE_API_TOKEN;
  if (!url || !token) return { ok: false, error: 'Vichare is not configured (VICHARE_API_URL / VICHARE_API_TOKEN)' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        reference: `AES-${req.orderNumber}`,
        payment_mode: 'prepaid',
        declared_value: req.amountPaise / 100,
        weight_grams: req.weightGrams,
        consignee: req.address,
        items: req.items.map((i) => ({ name: `${i.name} (${i.size})`, quantity: i.qty, price: i.unit_price_paise / 100 })),
      }),
      cache: 'no-store',
    });
    const raw = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: `Vichare responded ${res.status}`, raw };
    const awb = raw?.awb ?? raw?.awb_number ?? raw?.data?.awb;   // adjust to Vichare's response shape
    if (!awb) return { ok: false, error: 'No AWB in Vichare response', raw };
    return { ok: true, awb: String(awb), trackingUrl: raw?.tracking_url ?? raw?.data?.tracking_url, raw };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Vichare request failed' };
  }
}
