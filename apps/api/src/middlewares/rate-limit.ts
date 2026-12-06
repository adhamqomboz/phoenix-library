import type { ApiErrorBody } from "@phoenix/shared";
import { rateLimit } from "express-rate-limit";

import { env } from "../config/env";

const MINUTE = 60_000;

function limiter(windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Tests send many requests from one address; rate-limit tests enable it explicitly.
    skip: () => env.NODE_ENV === "test" && process.env.ENABLE_RATE_LIMIT !== "1",
    handler: (_req, res) => {
      const body: ApiErrorBody = {
        error: { code: "RATE_LIMITED", message: "Too many requests, please try again later" },
      };
      res.status(429).json(body);
    },
  });
}

/** Sign-in, sign-up and password reset: 10 attempts per 15 minutes per IP. */
export const authRateLimit = limiter(15 * MINUTE, 10);

/** Public visitor forms (donations, volunteers, partners, contact): 5 per hour per IP. */
export const formRateLimit = limiter(60 * MINUTE, 5);
