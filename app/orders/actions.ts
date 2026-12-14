'use server';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { cleanPhone, validPhone } from '@/lib/address';
import { rememberOrder } from '@/lib/my-orders';
import { keep, type FormState } from '@/lib/forms';

// For another phone or computer: the order number together with the mobile number on the order.
export async function findOrder(_: FormState, fd: FormData): Promise<FormState> {
  const number = String(fd.get('number') ?? '').replace(/\D/g, ''), phone = cleanPhone(fd.get('phone'));
  if (!/^\d{1,12}$/.test(number)) return { error: 'Enter your order number, like 1051.', values: keep(fd) };
  if (!validPhone(phone)) return { error: 'Enter the 10 digit mobile number used for the order.', values: keep(fd) };
  const { data, error } = await supabaseAdmin().from('orders').select('id').eq('number', number).eq('shipping_address->>phone', phone).not('status', 'in', '(pending,failed)').maybeSingle();
  if (error) { console.error('find order', error); return { error: 'Could not look that up. Please try again.', values: keep(fd) }; }
  if (!data) return { error: 'No order matches that order number and mobile number.', values: keep(fd) };
  await rememberOrder(data.id);
  redirect('/orders');
}
