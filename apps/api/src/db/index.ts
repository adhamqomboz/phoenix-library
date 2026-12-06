import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../config/env";
import * as schema from "./schema";

// The pool opens connections lazily, on the first query.
export const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });

export const db = drizzle(pool, { schema });

export type Db = typeof db;
/** The `tx` handed to db.transaction(async (tx) => ...). Services accept Db | Tx. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export { schema };
