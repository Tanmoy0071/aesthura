'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const keep = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([k, v]) => k !== 'password' && typeof v === 'string')) as Record<string, string>;

const safeNext = (n: FormDataEntryValue | null) => {
  const v = typeof n === 'string' ? n : '';
  return v.startsWith('/') && !v.startsWith('//') ? v : '/account';
};
async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || h.get('origin') || `https://${h.get('host')}`;
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get('email') || '').trim(), password = String(fd.get('password') || '');
  if (!email || !password) return { error: 'Enter your email and password.', values: keep(fd) };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message === 'Email not confirmed' ? 'Confirm your email first. Check your inbox for the link.' : 'Email or password is wrong.', values: keep(fd) };
  redirect(safeNext(fd.get('next')));
}

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const full_name = String(fd.get('full_name') || '').trim();
  const phone = String(fd.get('phone') || '').replace(/\D/g, '').slice(-10);
  const email = String(fd.get('email') || '').trim(), password = String(fd.get('password') || '');
  if (full_name.length < 2) return { error: 'Enter your full name.', values: keep(fd) };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: 'Enter a 10 digit Indian mobile number.', values: keep(fd) };
  if (password.length < 8) return { error: 'Use a password of at least 8 characters.', values: keep(fd) };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name, phone }, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(safeNext(fd.get('next')))}` },
  });
  if (error) return { error: error.message, values: keep(fd) };
  if (data.session) redirect(safeNext(fd.get('next')));
  return { ok: `We sent a confirmation link to ${email}. Open it to finish signing up.` };
}

export async function forgot(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get('email') || '').trim();
  if (!email) return { error: 'Enter your email.', values: keep(fd) };
  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/account/password` });
  return { ok: 'If that email has an account, a reset link is on its way.' };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get('password') || '');
  if (password.length < 8) return { error: 'Use a password of at least 8 characters.', values: keep(fd) };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message, values: keep(fd) };
  return { ok: 'Password updated.' };
}
