import { createClient } from '@supabase/supabase-js';
import { TEES, type Tee } from './data';

export type VariantMap = Record<string, Record<string, string>>; // tee id -> size -> variant id

// Live prices, sold-out sizes and variant ids from Supabase; falls back to lib/data.ts if the database is unreachable.
export async function getCatalog(): Promise<{ tees: Record<string, Tee>; variants: VariantMap }> {
  const tees: Record<string, Tee> = structuredClone(TEES);
  const variants: VariantMap = {};
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const { data, error } = await db.from('products').select('id,name,price_paise,variants(id,size,stock,sort)');
    if (error || !data) return { tees, variants };
    for (const p of data) {
      const t = tees[p.id]; if (!t) continue;
      const vs = [...(p.variants as { id: string; size: string; stock: number; sort: number }[])].sort((a, b) => a.sort - b.sort);
      t.name = p.name; t.price = p.price_paise / 100;
      t.sizes = vs.map((v) => v.size); t.out = vs.filter((v) => v.stock <= 0).map((v) => v.size);
      variants[p.id] = Object.fromEntries(vs.map((v) => [v.size, v.id]));
    }
  } catch { /* offline build: keep static data */ }
  return { tees, variants };
}
