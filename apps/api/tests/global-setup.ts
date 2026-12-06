import { Client } from "pg";

import { runMigrations } from "../src/db/migrations";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://phoenix:phoenix@localhost:5432/phoenix_test";

/** Rebuilds the test database from the migrations once per `vitest` run. */
export default async function setup() {
  if (!new URL(TEST_DATABASE_URL).pathname.endsWith("_test")) {
    throw new Error(`Refusing to wipe a database whose name does not end in _test: ${TEST_DATABASE_URL}`);
  }

  const client = new Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query(
      "DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;",
    );
  } finally {
    await client.end();
  }

  await runMigrations(TEST_DATABASE_URL);
}
