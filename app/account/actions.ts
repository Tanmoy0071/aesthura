'use server';
import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';

export type Address = { id: string; full_name: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: string; is_default: boolean };
export type AddressState = { error?: string; address?: Address; values?: Record<string, string> } | undefined;

// Couriers (Vichare) accept only plain English text, so addresses are kept to English letters, numbers and common punctuation.
// Phone keyboards' curly quotes and long dashes are straightened first rather than refused.
const straighten = (s: string) => s.replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"').replace(/[‐‑‒–—―]/g, '-').replace(/\s+/g, ' ').trim();
const ENGLISH = /^[A-Za-z0-9 .,'"\/#&()\-:;+@]*$/;

export async function addAddress(_: AddressState, fd: FormData): Promise<AddressState> {
  const v = (k: string) => straighten(String(fd.get(k) || ''));
  const row = {
    full_name: v('full_name'), phone: v('phone').replace(/\D/g, '').slice(-10), line1: v('line1'), line2: v('line2') || null,
    city: v('city'), state: v('state'), pincode: v('pincode'), is_default: fd.get('is_default') === 'on',
  };
  if (row.full_name.length < 2) return { error: 'Enter the full name for delivery.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  if (!/^[6-9]\d{9}$/.test(row.phone)) return { error: 'Enter a 10 digit Indian mobile number.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  if (row.line1.length < 3) return { error: 'Enter the house number and street.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  if (row.city.length < 2 || row.state.length < 2) return { error: 'Enter the city and state.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  if (![row.full_name, row.line1, row.line2 ?? '', row.city].every((x) => ENGLISH.test(x)))
    return { error: 'Please write the name and address in English letters (A to Z) and numbers.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  if (!/^[1-9]\d{5}$/.test(row.pincode)) return { error: 'Enter a 6 digit PIN code.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('addresses').insert(row).select().single();
  if (error) return { error: 'Could not save that address. Please try again.', values: Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x)])) };
  revalidatePath('/account'); revalidatePath('/checkout');
  return { address: data as Address };
}

export async function deleteAddress(fd: FormData) {
  const supabase = await supabaseServer();
  await supabase.from('addresses').delete().eq('id', String(fd.get('id')));
  revalidatePath('/account');
}

export async function makeDefault(fd: FormData) {
  const supabase = await supabaseServer();
  await supabase.from('addresses').update({ is_default: true }).eq('id', String(fd.get('id')));
  revalidatePath('/account');
}
