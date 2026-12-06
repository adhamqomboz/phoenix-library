import type { CookieOptions, Response } from "express";

import { env, isProduction } from "../config/env";

export const ACCESS_COOKIE = "phx_at";
export const REFRESH_COOKIE = "phx_rt";
/**
 * Not secret: only tells the Next.js middleware that a sign-in exists, so it can
 * guard /reader and /admin even after the 15-minute access cookie has expired.
 */
export const SESSION_HINT_COOKIE = "phx_session";

/** The refresh token is only ever sent to the auth endpoints. */
const REFRESH_PATH = "/api/auth";

const base: CookieOptions = { httpOnly: true, secure: isProduction, sameSite: "lax" };

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const refreshMaxAge = env.REFRESH_TOKEN_TTL_DAYS * 86_400_000;
  res.cookie(ACCESS_COOKIE, accessToken, { ...base, path: "/", maxAge: env.ACCESS_TOKEN_TTL * 1000 });
  res.cookie(REFRESH_COOKIE, refreshToken, { ...base, path: REFRESH_PATH, maxAge: refreshMaxAge });
  res.cookie(SESSION_HINT_COOKIE, "1", { ...base, httpOnly: false, path: "/", maxAge: refreshMaxAge });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: "/" });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
  res.clearCookie(SESSION_HINT_COOKIE, { ...base, httpOnly: false, path: "/" });
}

// Short-lived cookies that carry the Google OAuth state across the redirect.
export const OAUTH_STATE_COOKIE = "phx_oauth_state";
export const OAUTH_VERIFIER_COOKIE = "phx_oauth_verifier";
export const OAUTH_RETURN_COOKIE = "phx_oauth_return";
const OAUTH_PATH = "/api/auth/google";

export function setOAuthCookies(res: Response, values: { state: string; verifier: string; returnTo: string }) {
  const opts: CookieOptions = { ...base, path: OAUTH_PATH, maxAge: 10 * 60_000 };
  res.cookie(OAUTH_STATE_COOKIE, values.state, opts);
  res.cookie(OAUTH_VERIFIER_COOKIE, values.verifier, opts);
  res.cookie(OAUTH_RETURN_COOKIE, values.returnTo, opts);
}

export function clearOAuthCookies(res: Response) {
  for (const name of [OAUTH_STATE_COOKIE, OAUTH_VERIFIER_COOKIE, OAUTH_RETURN_COOKIE]) {
    res.clearCookie(name, { ...base, path: OAUTH_PATH });
  }
}
