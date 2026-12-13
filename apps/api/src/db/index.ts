import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../config/env";
import { logger } from "../lib/logger";
import * as schema from "./schema";

// The pool opens connections lazily, on the first query.
export const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });

// An idle connection the database server closes (hosted databases do this) is reported here.
// Without a listener Node treats it as an uncaught error and the whole API exits; the pool
// already discards the broken client and opens a new one on the next query.
pool.on("error", (err) => {
  logger.warn({ err: err.message }, "Idle database connection closed; it will be replaced");
});

export const db = drizzle(pool, { schema });

export type Db = typeof db;
/** The `tx` handed to db.transaction(async (tx) => ...). Services accept Db | Tx. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export { schema };
