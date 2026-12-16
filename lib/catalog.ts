import 'server-only';
import { prisma } from './prisma';
import { DEFAULT_CHART, readChart, type Tee, type Look } from './data';

// Products, prices, sizes and stock come from the database; edit them in /admin.
export async function getCatalog(): Promise<{ tees: Record<string, Tee>; looks: Look[] }> {
  const rows = await prisma.products.findMany({
    // ₹0 test products never show on the live site
    where: { active: true, ...(process.env.NODE_ENV === 'production' && { price_paise: { gt: 0 } }) },
    orderBy: [{ sort: 'asc' }, { name: 'asc' }],
    include: { variants: { orderBy: { sort: 'asc' } } },
  });
  const tees: Record<string, Tee> = {};
  const looks: Look[] = [];
  for (const p of rows) {
    tees[p.id] = {
      id: p.id, name: p.name, price: p.price_paise / 100, isNew: p.is_new, copy: p.description ?? '',
      sizes: p.variants.map((v) => v.size), out: p.variants.filter((v) => v.stock <= 0).map((v) => v.size),
      photos: p.images.length ? p.images : [p.image_front, p.image_back].filter((x): x is string => !!x),
      chart: readChart(p.size_chart) ?? DEFAULT_CHART,
      codAdvance: p.cod_advance_paise ? p.cod_advance_paise / 100 : null,
    };
    // a product walks the runway only once it has a cut-out model photo
    if (p.runway_photo) looks.push({ id: p.id, title: p.name, aura: p.aura, tee: p.id, styled: p.styled, photo: p.runway_photo });
  }
  return { tees, looks };
}
