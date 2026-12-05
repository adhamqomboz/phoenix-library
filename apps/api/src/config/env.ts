import { z } from "zod";

// Load apps/api/.env when present (Node's built-in loader, no dotenv needed).
// Variables already set in the environment take precedence.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment (production, CI, tests).
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  APP_URL: z.url().default("http://localhost:3000"),
  // Required from phase 1 (database). Optional until then so the skeleton boots without Postgres.
  DATABASE_URL: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
