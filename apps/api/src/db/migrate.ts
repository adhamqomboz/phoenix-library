// npm run db:migrate
import { env } from "../config/env";
import { runMigrations } from "./migrations";

await runMigrations(env.DATABASE_URL);
console.log("Migrations applied.");
