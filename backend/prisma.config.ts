import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

dotenv.config({ quiet: true });

// Used by the Prisma CLI only. The app connects through src/database/prisma.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Left undefined when unset, so `prisma generate` works without a database.
  datasource: { url: process.env.DATABASE_URL },
});
