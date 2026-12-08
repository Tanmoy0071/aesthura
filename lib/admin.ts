import 'server-only';
import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';

// Admins are the emails listed in ADMIN_EMAILS (comma separated). Checked on the server for every admin page and action.
export const isAdminEmail = (email?: string | null) =>
  !!email && (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());

export async function requireAdmin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !isAdminEmail(user.email)) redirect('/admin/login');
  return user;
}
