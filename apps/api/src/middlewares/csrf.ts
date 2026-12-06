import type { RequestHandler } from "express";

import { env } from "../config/env";
import { forbidden } from "../lib/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function originOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

/**
 * CSRF protection, together with SameSite=Lax cookies: a request that changes
 * data must come from our own site. Browsers always send Origin (or at least
 * Referer) on such requests, so a foreign or missing origin is refused when the
 * request carries cookies. Requests without cookies (curl, server-to-server)
 * cannot ride on a user's session, so they pass.
 */
export function verifyOrigin(allowedOrigins: string[] = [new URL(env.APP_URL).origin]): RequestHandler {
  const allowed = new Set(allowedOrigins);

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = originOf(req.get("origin")) ?? originOf(req.get("referer"));
    if (origin) return allowed.has(origin) ? next() : next(forbidden("Cross-site request refused"));

    const hasCookies = Boolean(req.headers.cookie);
    return hasCookies ? next(forbidden("Missing Origin header")) : next();
  };
}
