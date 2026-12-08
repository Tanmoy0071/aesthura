// Aesthura catalog. The two tees are the only products; bottoms and shoes only style the looks.
export const BRAND = 'Aesthura';

export type Tee = {
  id: string; name: string; price: number; isNew?: boolean;
  sizes: string[]; out: string[];
  photos: { front: string; back: string };
  copy: string;
};

export const TEES: Record<string, Tee> = {
  'web-mesh-tee-black': {
    id: 'web-mesh-tee-black', name: 'Spiderman, Black', price: 1499, isNew: true,
    sizes: ['S', 'M', 'L', 'XL'], out: [],
    photos: { front: '/tees/web-mesh-tee-black-front.jpg', back: '/tees/web-mesh-tee-black-back.jpg' },
    copy: 'Black open mesh knit with a white web print over the shoulders and down the front.',
  },
  'web-mesh-tee-red-navy': {
    id: 'web-mesh-tee-red-navy', name: 'Spiderman', price: 1499,
    sizes: ['S', 'M', 'L', 'XL'], out: ['XL'],
    photos: { front: '/tees/web-mesh-tee-red-navy-front.jpg', back: '/tees/web-mesh-tee-red-navy-back.jpg' },
    copy: 'Navy mesh with a red web panel down the front and a red yoke across the back.',
  },
};

export type Look = { id: string; title: string; aura: string; tee: string; styled: string; photo: string };

// two real models; the runway ring alternates them in a loop
export const LOOKS: Look[] = [
  {
    id: 'spiderman-black', title: 'Spiderman, Black', aura: '#c9d1da', tee: 'web-mesh-tee-black',
    styled: 'Styled with washed grey wide denim and black boots.', photo: '/runway/web-mesh-tee-black.webp',
  },
  {
    id: 'spiderman', title: 'Spiderman', aura: '#f0d2cc', tee: 'web-mesh-tee-red-navy',
    styled: 'Styled with light wash wide denim and white sneakers.', photo: '/runway/web-mesh-tee-red-navy.webp',
  },
];

// model photo shape (width / height) and where the tee pin sits on it, in %
export const FIG_AR = 900 / 1500;
// where the tee pin sits on the figure, in % of the figure box
export const TEE_PIN = { x: 50, y: 27 };
export const DEFAULT_SIZE = 'M';
export { inr as money } from './money';
export const nn = (i: number) => String(i + 1).padStart(2, '0');
