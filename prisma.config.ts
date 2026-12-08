import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: '.env.local' });

// The CLI (db pull, migrate) needs the direct connection; the app uses DATABASE_URL (pooler) in lib/prisma.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: process.env.DIRECT_URL ?? '' },
});
