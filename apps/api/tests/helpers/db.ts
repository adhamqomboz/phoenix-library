import { sql } from "drizzle-orm";

import { db } from "../../src/db";

/** Empties every application table. Call it in beforeEach of tests that write data. */
export async function resetDb() {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  if (rows.length === 0) return;
  const tables = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`));
}

/** The Postgres error code of a rejected query (e.g. 23505 unique, 23514 check), or undefined. */
export async function pgErrorCode(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    // Drizzle wraps driver errors; the pg error is the cause.
    const e = err as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
}
