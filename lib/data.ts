// Aesthura constants. Products and looks live in the database (lib/catalog.ts, edited in /admin).
export const BRAND = 'Aesthura';

export type Tee = {
  id: string; name: string; price: number; isNew?: boolean;
  sizes: string[]; out: string[];
  photos: string[]; // product photos in display order, the first is the main one
  copy: string;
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
