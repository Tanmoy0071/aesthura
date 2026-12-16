'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@/lib/generated/prisma/client';
import { isAdminEmail, requireAdmin } from '@/lib/admin';
import { keep, type FormState } from '@/lib/forms';

export async function adminLogin(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get('email') || '').trim(), password = String(fd.get('password') || '');
  if (!email || !password) return { error: 'Enter your email and password.', values: keep(fd) };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Email or password is wrong.', values: keep(fd) };
  if (!isAdminEmail(data.user.email)) {
    await supabase.auth.signOut();
    return { error: 'This account is not an admin.', values: keep(fd) };
  }
  redirect('/admin');
}

export async function adminForgot(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get('email') || '').trim();
  if (!email) return { error: 'Enter your email.', values: keep(fd) };
  if (isAdminEmail(email)) {
    const h = await headers(), origin = process.env.NEXT_PUBLIC_SITE_URL || h.get('origin') || `https://${h.get('host')}`;
    const { error } = await (await supabaseServer()).auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback` });
    if (error) console.error('admin reset', error);
  }
  return { ok: 'If that email is an admin, a reset link is on its way.' }; // the same for everyone, so it gives no emails away
}

export async function adminPassword(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const password = String(fd.get('password') || '');
  if (password.length < 8) return { error: 'Use a password of at least 8 characters.' };
  const { error } = await (await supabaseServer()).auth.updateUser({ password });
  return error ? { error: error.message } : { ok: 'Password updated.' };
}

const MAX_PHOTO = 5 * 1024 * 1024;

// Uploads a picked photo to the "products" bucket and returns its public URL; keeps the current one if none was picked.
async function photo(fd: FormData, field: string, id: string): Promise<string> {
  const current = String(fd.get(`${field}_url`) || '').trim();
  const file = fd.get(field);
  if (!(file instanceof File) || file.size === 0) return current;
  if (!file.type.startsWith('image/')) throw new Error('Photos must be images.');
  if (file.size > MAX_PHOTO) throw new Error('Each photo must be under 5 MB.');
  const path = `${id}/${field}-${Date.now()}.${file.name.split('.').pop()?.toLowerCase() || 'jpg'}`;
  const storage = supabaseAdmin().storage.from('products');
  const { error } = await storage.upload(path, file, { contentType: file.type });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}

const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

// Gives the admin's browser a one-time link to upload one product photo straight to the "products" bucket,
// so photos never pass through our server (Vercel caps a request at 4.5 MB).
export async function photoUploadLink(productId: string, type: string): Promise<{ path: string; token: string; url: string } | { error: string }> {
  await requireAdmin();
  const ext = PHOTO_TYPES[type];
  if (!ext) return { error: 'Photos must be JPG, PNG, WebP or AVIF.' };
  const folder = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(productId) ? productId : 'unsorted';
  const path = `${folder}/photo-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storage = supabaseAdmin().storage.from('products');
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error) { console.error('photo upload link', error); return { error: 'Could not start the upload. Please try again.' }; }
  return { path, token: data.token, url: storage.getPublicUrl(path).data.publicUrl };
}

// Only photos in our own bucket or the site's own files can be saved on a product
function photoList(fd: FormData) {
  const bucket = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/products/`;
  const ok = (u: string) => u.startsWith(bucket) || /^\/[\w\-./]+\.(jpe?g|png|webp|avif)$/i.test(u);
  return [...new Set(fd.getAll('images').map((x) => String(x).trim()).filter(ok))].slice(0, 30);
}

// "S: 37.0, 26.4" per line -> size chart rows (chest, length in inches); empty -> no chart
function parseChart(raw: string, note: string) {
  const rows = [];
  for (const line of raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^([A-Za-z0-9]{1,6})\s*[:=,]\s*(\d{1,3}(?:\.\d{1,2})?)\s*[,x ]\s*(\d{1,3}(?:\.\d{1,2})?)$/.exec(line);
    if (!m) throw new Error(`"${line}" is not a size chart line. Write it like S: 37.0, 26.4`);
    rows.push({ size: m[1].toUpperCase(), chest: m[2], length: m[3] });
  }
  return rows.length ? { note: note.slice(0, 200), rows } : null;
}

// "S=10, M=5, L=0" -> [{ size: 'S', stock: 10 }, ...]
function parseSizes(raw: string) {
  const out: { size: string; stock: number }[] = [];
  for (const part of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^([A-Za-z0-9]{1,6})\s*=\s*(\d{1,5})$/.exec(part);
    if (!m) throw new Error(`"${part}" is not a size. Write sizes like S=10, M=5.`);
    if (out.some((o) => o.size === m[1].toUpperCase())) throw new Error(`Size ${m[1]} is listed twice.`);
    out.push({ size: m[1].toUpperCase(), stock: Number(m[2]) });
  }
  if (!out.length) throw new Error('Add at least one size, like S=10.');
  return out;
}

// Sets the runway order: the products in the order given come first, 1, 2, 3...
export async function saveRunwayOrder(ids: string[]): Promise<{ ok?: string; error?: string }> {
  await requireAdmin();
  if (!Array.isArray(ids) || ids.length > 200 || ids.some((x) => typeof x !== 'string')) return { error: 'Could not read the order.' };
  try {
    await prisma.$transaction(ids.map((id, i) => prisma.products.update({ where: { id }, data: { sort: (i + 1) * 10 } })));
  } catch (e) {
    console.error('runway order', e);
    return { error: 'Could not save the order. Please reload and try again.' };
  }
  revalidatePath('/'); revalidatePath('/admin'); revalidatePath('/admin/runway');
  return { ok: 'Saved. The runway shows the looks in this order now.' };
}

export async function saveProduct(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const isNewProduct = fd.get('is_new_product') === '1';
  const id = String(fd.get('id') || '').trim().toLowerCase();
  const name = String(fd.get('name') || '').trim();
  const price = fd.get('price') ? Number(fd.get('price')) : NaN;
  try {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error('The ID can only use a-z, 0-9 and dashes, like black-tee.');
    if (name.length < 2) throw new Error('Enter a product name.');
    if (!Number.isFinite(price) || (price !== 0 && price < 1) || price > 1_000_000) throw new Error('Enter a price in rupees, or 0 for a test product.');
    const sizes = parseSizes(String(fd.get('sizes') || ''));
    if (isNewProduct && (await prisma.products.findUnique({ where: { id }, select: { id: true } }))) throw new Error('A product with this ID already exists.');

    const chart = parseChart(String(fd.get('chart') || ''), String(fd.get('chart_note') || '').trim());
    const images = photoList(fd);
    if (!images.length) throw new Error('Add at least one photo.');
    const runway = await photo(fd, 'runway_photo', id);
    const fields = {
      name, price_paise: Math.round(price * 100), description: String(fd.get('copy') || '').trim(), styled: String(fd.get('styled') || '').trim(),
      aura: /^#[0-9a-f]{6}$/i.test(String(fd.get('aura'))) ? String(fd.get('aura')) : '#e7e4df',
      is_new: fd.get('is_new') === 'on', active: fd.get('active') === 'on', sort: Math.trunc(Number(fd.get('sort')) || 0),
      size_chart: chart ?? Prisma.DbNull, images, image_front: images[0], image_back: images[1] ?? null, runway_photo: runway || null,
    };

    await prisma.$transaction([
      prisma.products.upsert({ where: { id }, create: { id, ...fields }, update: fields }),
      ...sizes.map((s, i) => prisma.variants.upsert({
        where: { product_id_size: { product_id: id, size: s.size } },
        create: { product_id: id, size: s.size, stock: s.stock, sort: i },
        update: { stock: s.stock, sort: i },
      })),
    ]);
    // sizes taken off the list: delete them, or zero their stock if past orders still point at them
    const gone = await prisma.variants.findMany({ where: { product_id: id, size: { notIn: sizes.map((s) => s.size) } }, select: { id: true } });
    for (const v of gone) await prisma.variants.delete({ where: { id: v.id } }).catch(() => prisma.variants.update({ where: { id: v.id }, data: { stock: 0 } }));
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not save the product.', values: keep(fd) };
  }
  revalidatePath('/');
  revalidatePath('/admin');
  redirect('/admin');
}
