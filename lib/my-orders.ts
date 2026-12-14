import 'server-only';
import { cookies } from 'next/headers';

// There are no customer accounts. Each browser keeps the IDs of its own orders in a cookie that page scripts cannot read.
// The IDs are random UUIDs, so holding one is what proves the order was placed, or looked up, on this device.
const NAME = 'aesthura-orders', MAX = 40, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export async function myOrderIds(): Promise<string[]> {
  return ((await cookies()).get(NAME)?.value ?? '').split('.').filter((id) => UUID.test(id)).slice(0, MAX);
}

// Only works inside a server action
export async function rememberOrder(id: string) {
  const ids = [id, ...(await myOrderIds()).filter((x) => x !== id)].slice(0, MAX);
  (await cookies()).set(NAME, ids.join('.'), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 400 * 24 * 60 * 60 });
}
