import { PrismaPg } from '@prisma/adapter-pg';

import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

if (!env.databaseUrl) {
  throw new Error('DATABASE_URL is not set. Add it to backend/.env');
}

/** One client, and so one connection pool, for the whole process. */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.databaseUrl, connectionTimeoutMillis: 5_000 }),
});
