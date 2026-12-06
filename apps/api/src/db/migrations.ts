import path from "node:path";

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** apps/api/drizzle. npm workspace scripts and the production container run from apps/api. */
export const MIGRATIONS_DIR = path.resolve(process.cwd(), "drizzle");

/** Applies every pending migration in apps/api/drizzle. Safe to run more than once. */
export async function runMigrations(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_DIR });
  } finally {
    await pool.end();
  }
}
