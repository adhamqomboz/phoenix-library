import { randomBytes } from "node:crypto";

import { z } from "zod";

// Load apps/api/.env when present (Node's built-in loader, no dotenv needed).
// Variables already set in the environment take precedence.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment (production, CI, tests).
}

/** Empty strings in .env mean "not set". */
const optionalString = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

/** "15m", "1h", "30s" or "2d" → seconds. */
const duration = z
  .string()
  .regex(/^\d+[smhd]$/, 'Use a number followed by s, m, h or d, e.g. "15m"')
  .transform((v) => Number(v.slice(0, -1)) * { s: 1, m: 60, h: 3600, d: 86_400 }[v.slice(-1) as "s" | "m" | "h" | "d"]);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  APP_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

  // Sign-in. JWT_ACCESS_SECRET is required in production (checked below).
  JWT_ACCESS_SECRET: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters").optional(),
  ),
  ACCESS_TOKEN_TTL: duration.default(15 * 60),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  // Google sign-in is turned off until both values are set.
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_REDIRECT_URI: z.url().default("http://localhost:3000/api/auth/google/callback"),

  // Mail (Resend). Outgoing mail is turned off until RESEND_API_KEY is set.
  RESEND_API_KEY: optionalString,
  MAIL_FROM: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.string().trim().min(1).default("Phoenix Library <onboarding@resend.dev>"),
  ),

  // Cloudinary is turned off until all three credentials are set.
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  CLOUDINARY_FOLDER: z.string().trim().min(1).default("phoenix-dev"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

const data = parsed.data;

if (!data.JWT_ACCESS_SECRET) {
  if (data.NODE_ENV === "production") {
    console.error("Invalid environment variables:\n✖ JWT_ACCESS_SECRET is required in production");
    process.exit(1);
  }
  // Development and tests: a random key per process. Restarting the server only
  // expires access tokens (15 min); sessions survive through the refresh token.
  data.JWT_ACCESS_SECRET = randomBytes(48).toString("base64url");
  if (data.NODE_ENV === "development") {
    console.warn("JWT_ACCESS_SECRET is not set: using a temporary key for this run.");
  }
}

export const env = data as typeof data & { JWT_ACCESS_SECRET: string };
export const isProduction = env.NODE_ENV === "production";
export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export const mailEnabled = Boolean(env.RESEND_API_KEY);
export const cloudinaryEnabled = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);
