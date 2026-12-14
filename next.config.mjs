const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

/** @type {import('next').NextConfig} */
export default {
  images: {
    formats: ['image/avif', 'image/webp'],
    // product photos uploaded in /admin live in Supabase Storage
    remotePatterns: supabase ? [{ protocol: 'https', hostname: supabase.hostname, pathname: '/storage/v1/object/public/**' }] : [],
  },
  // pages from when customers had accounts
  redirects: async () => ['/account/:path*', '/login', '/signup', '/forgot'].map((source) => ({ source, destination: '/orders', permanent: false })),
  // admin photo uploads go through a server action (default limit 1 MB) and proxy.ts (default limit 10 MB)
  experimental: { serverActions: { bodySizeLimit: '16mb' }, proxyClientMaxBodySize: '16mb' },
};
