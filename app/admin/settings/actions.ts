'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { FormState } from '@/app/auth/actions';

export async function setShipping(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const on = fd.get('enabled') === '1';
  const { error } = await supabaseAdmin().from('store_settings')
    .update({ shipping_enabled: on, updated_at: new Date().toISOString(), updated_by: admin.email }).eq('id', true).select('id').single();
  if (error) { console.error('set shipping', error); return { error: 'Could not save. Please try again.' }; }
  revalidatePath('/admin/settings'); revalidatePath('/checkout');
  return { ok: on ? 'Shipping charges are on.' : 'Shipping charges are off.' };
}
