// Aesthura constants. Products and looks live in the database (lib/catalog.ts, edited in /admin).
export const BRAND = 'Aesthura';

export type SizeChart = { note: string; rows: { size: string; chest: string; length: string }[] };

// The Aesthura size chart, shown for any product that has no chart of its own
export const DEFAULT_CHART: SizeChart = {
  note: "Semi-compressed slim fit. Men's and women's sizes.",
  rows: [
    { size: 'S', chest: '37.0', length: '26.4' }, { size: 'M', chest: '38.4', length: '27.6' }, { size: 'L', chest: '41.0', length: '28.0' },
    { size: 'XL', chest: '42.6', length: '28.3' }, { size: 'XXL', chest: '44.6', length: '28.6' },
  ],
};

// A stored size chart, if it has at least one usable row
export function readChart(v: unknown): SizeChart | null {
  const o = v as { note?: unknown; rows?: unknown } | null;
  if (!o || typeof o !== 'object' || !Array.isArray(o.rows)) return null;
  const rows = o.rows.filter((r): r is { size: string; chest: string; length: string } => !!r && typeof r.size === 'string' && typeof r.chest === 'string' && typeof r.length === 'string');
  return rows.length ? { note: typeof o.note === 'string' ? o.note : '', rows } : null;
}

export type Tee = {
  id: string; name: string; price: number; isNew?: boolean;
  sizes: string[]; out: string[];
  photos: string[]; // product photos in display order, the first is the main one
  copy: string;
  chart?: SizeChart | null; // measurements in inches, shown in the Size chart panel
  codAdvance?: number | null; // test products only: COD charge in rupees instead of the usual ₹99
};

export type Look = { id: string; title: string; aura: string; tee: string; styled: string; photo: string };

// model photo shape (width / height) and where the tee pin sits on it, in %
export const FIG_AR = 900 / 1500;
// where the tee pin sits on the figure, in % of the figure box
export const TEE_PIN = { x: 50, y: 27 };
export const DEFAULT_SIZE = 'M';
export { inr as money } from './money';
export const nn = (i: number) => String(i + 1).padStart(2, '0');
