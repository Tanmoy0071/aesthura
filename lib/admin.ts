import 'server-only';
import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';

// Admins are the emails listed in ADMIN_EMAILS (comma separated). Checked on the server for every admin page and action.
export const isAdminEmail = (email?: string | null) =>
  !!email && (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());

// The signed-in admin, or null for everyone else
export async function currentAdmin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user && isAdminEmail(user.email) ? user : null;
}

export async function requireAdmin() {
  const user = await currentAdmin();
  if (!user) redirect('/admin/login');
  return user;
}
