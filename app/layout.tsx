import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Archivo variable (weight 100-900, width 62-125%), self-hosted from @fontsource-variable/archivo
const archivo = localFont({
  src: '../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2',
  variable: '--font-archivo', weight: '100 900', display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});

export const metadata: Metadata = {
  title: 'Try the Look | Aesthura Runway',
  description: 'Six Aesthura looks on the runway. Turn it, open a look and tap the pin to shop the Web Mesh Tee.',
  icons: { icon: '/favicon.svg' },
  openGraph: { type: 'website', title: 'Try the Look | Aesthura Runway', description: 'Six looks, two Web Mesh Tees, tap to shop.' },
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        {/* lets the CSS hide the runway bodies until the engine places them (no-JS shows one look) */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      {/* browser extensions (password managers, Grammarly, colour pickers) add attributes here before React loads */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
