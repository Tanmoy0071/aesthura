import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import ProductForm from '@/components/ProductForm';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { readChart } from '@/lib/data';

export const metadata = { title: 'Edit product | Aesthura admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const p = id === 'new' ? null : await prisma.products.findUnique({ where: { id }, include: { variants: { orderBy: { sort: 'asc' } } } });
  if (id !== 'new' && !p) notFound();
  return (
    <>
      <Header home={false} />
      <main className="pg">
        <p className="pg__alt"><Link href="/admin">All products</Link></p>
        <h1 className="pg__h">{p ? p.name : 'New product'}</h1>
        <ProductForm product={p && {
          id: p.id, name: p.name, price: String(p.price_paise / 100), copy: p.description ?? '', styled: p.styled, aura: p.aura,
          is_new: p.is_new, active: p.active, sort: String(p.sort),
          sizes: p.variants.map((v) => `${v.size}=${v.stock}`).join(', '),
          images: p.images.length ? p.images : [p.image_front, p.image_back].filter((x): x is string => !!x), runway_photo: p.runway_photo ?? '',
          chart: readChart(p.size_chart)?.rows.map((r) => `${r.size}: ${r.chest}, ${r.length}`).join('\n') ?? '', chart_note: readChart(p.size_chart)?.note ?? '',
        }} />
      </main>
    </>
  );
}
