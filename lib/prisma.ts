import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

// One client per server process (dev hot reload would otherwise open a new pool on every edit).
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient({
  // keep idle connections for a minute (default 10 s): opening a new one to Supabase can take seconds
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, idleTimeoutMillis: 60_000 }),
  // wait for a slow connection instead of failing the save after the default 2 s
  transactionOptions: { maxWait: 15_000, timeout: 20_000 },
});
if (process.env.NODE_ENV !== 'production') g.prisma = prisma;
