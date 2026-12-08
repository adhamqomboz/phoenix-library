import type { Request, RequestHandler, Response } from "express";
import {
  ArcticFetchError,
  OAuth2RequestError,
  UnexpectedErrorResponseBodyError,
  UnexpectedResponseError,
  decodeIdToken,
  generateCodeVerifier,
  generateState,
} from "arctic";
import { ZodError } from "zod";

import { env } from "../../config/env";
import {
  clearAuthCookies,
  clearOAuthCookies,
  OAUTH_RETURN_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  REFRESH_COOKIE,
  setAuthCookies,
  setOAuthCookies,
} from "../../lib/cookies";
import { AppError } from "../../lib/errors";
import { GOOGLE_SCOPES, google } from "../../lib/google";
import * as auth from "./auth.service";

const meta = (req: Request): auth.ClientMeta => ({ userAgent: req.get("user-agent") ?? "", ip: req.ip ?? "" });

async function signedIn(res: Response, status: number, result: { userId: string; tokens: auth.IssuedTokens }) {
  setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
  res.status(status).json(await auth.getMe(result.userId));
}

export const register: RequestHandler = async (req, res) => {
  res.status(201).json(await auth.register(req.body));
};

export const login: RequestHandler = async (req, res) => {
  await signedIn(res, 200, await auth.login(req.body, meta(req)));
};

export const refresh: RequestHandler = async (req, res) => {
  try {
    const result = await auth.refresh(req.cookies?.[REFRESH_COOKIE], meta(req));
    if (result.kind === "rotated") setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    res.json(await auth.getMe(result.userId));
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
};

export const logout: RequestHandler = async (req, res) => {
  await auth.logout(req.cookies?.[REFRESH_COOKIE], req.user?.sessionFamilyId);
  clearAuthCookies(res);
  res.status(204).end();
};

export const logoutAll: RequestHandler = async (req, res) => {
  await auth.logoutAll(req.user!.id);
  clearAuthCookies(res);
  res.status(204).end();
};

export const me: RequestHandler = async (req, res) => {
  res.json(await auth.getMe(req.user!.id));
};

export const verifyEmail: RequestHandler = async (req, res) => {
  await auth.verifyEmail(req.body.token);
  res.status(204).end();
};

export const resendVerification: RequestHandler = async (req, res) => {
  await auth.resendVerification(req.body.email);
  res.status(204).end();
};

export const forgotPassword: RequestHandler = async (req, res) => {
  await auth.forgotPassword(req.body.email);
  res.status(204).end();
};

export const resetPassword: RequestHandler = async (req, res) => {
  await auth.resetPassword(req.body.token, req.body.password);
  clearAuthCookies(res);
  res.status(204).end();
};

export const changePassword: RequestHandler = async (req, res) => {
  await auth.changePassword(req.user!.id, req.user!.sessionFamilyId, req.body);
  res.status(204).end();
};

// ---------------------------------------------------------------------------
// Google (authorization code flow with state and PKCE)
// ---------------------------------------------------------------------------

type Locale = "ar" | "en";
const oauthLocale = (value: unknown): Locale => (value === "en" ? "en" : "ar");

/**
 * Only same-site paths, so the callback cannot be turned into an open redirect.
 * A bare locale root ("/ar", "/en") means "the user's own dashboard", decided after sign-in.
 */
function safeReturnPath(value: unknown, locale: Locale = "ar") {
  const safe =
    typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\");
  // Never land back on a sign-in/sign-up page after signing in.
  if (!safe || /^\/(ar|en)\/auth(\/|$)/.test(value)) return `/${locale}`;
  return value;
}

const localeOfPath = (path: string): Locale => (path === "/en" || path.startsWith("/en/") ? "en" : "ar");
const loginError = (locale: Locale, reason: string, detail?: string) =>
  `${env.APP_URL}/${locale}/auth/login?error=${reason}${detail ? `&detail=${encodeURIComponent(detail)}` : ""}`;

/** A short, secret-free reason for a failed Google callback, for logs (and the page, outside production). */
function googleFailureDetail(err: unknown): string {
  if (err instanceof OAuth2RequestError) return `google:${err.code}${err.description ? ` (${err.description})` : ""}`;
  if (err instanceof ArcticFetchError) return "network: could not reach Google";
  if (err instanceof UnexpectedErrorResponseBodyError || err instanceof UnexpectedResponseError) {
    return `google: unexpected response ${err.status}`;
  }
  if (err instanceof ZodError) return `claims: ${err.issues.map((i) => i.path.join(".")).join(", ")}`;
  if (err instanceof AppError) return `app: ${err.code}`;
  const cause = err instanceof Error ? ((err as Error & { cause?: { code?: string } }).cause?.code ?? err.name) : "unknown";
  return `server: ${cause}`;
}

export const googleStart: RequestHandler = (req, res) => {
  const locale = oauthLocale(req.query.locale);
  // Not configured: send people back to the sign-in page with a readable message, not raw JSON.
  if (!google) return res.redirect(loginError(locale, "google_unavailable"));
  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, verifier, GOOGLE_SCOPES);
  url.searchParams.set("prompt", "select_account");
  setOAuthCookies(res, { state, verifier, returnTo: safeReturnPath(req.query.returnTo, locale) });
  res.redirect(url.toString());
};

export const googleCallback: RequestHandler = async (req, res) => {
  const returnTo = safeReturnPath(req.cookies?.[OAUTH_RETURN_COOKIE]);
  const locale = localeOfPath(returnTo);
  const fail = (reason: string) => res.redirect(loginError(locale, reason));

  const { code, state } = req.query;
  const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
  const verifier = req.cookies?.[OAUTH_VERIFIER_COOKIE];
  clearOAuthCookies(res);

  if (!google) return fail("google_unavailable");
  // The user pressed "Cancel" on Google's consent screen (or Google refused the request).
  if (typeof req.query.error === "string") {
    return fail(req.query.error === "access_denied" ? "google_cancelled" : "google_failed");
  }
  if (typeof code !== "string" || typeof state !== "string" || !expectedState || !verifier || state !== expectedState) {
    return fail("google_state");
  }

  try {
    const tokens = await google.validateAuthorizationCode(code, verifier);
    const claims = auth.googleClaimsSchema.parse(decodeIdToken(tokens.idToken()));
    const result = await auth.googleSignIn(claims, meta(req));
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    // Same landing rule as password sign-in: staff to the admin dashboard, readers to theirs.
    const isStaff = result.roles.includes("admin") || result.roles.includes("librarian");
    const target = returnTo === `/${locale}` ? `/${locale}/${isStaff ? "admin" : "reader"}` : returnTo;
    res.redirect(`${env.APP_URL}${target}`);
  } catch (err) {
    const detail = googleFailureDetail(err);
    req.log.warn({ err, detail }, "Google sign-in failed");
    if (err instanceof AppError && err.code === "ACCOUNT_DISABLED") return fail("account_disabled");
    res.redirect(loginError(locale, "google_failed", env.NODE_ENV === "production" ? undefined : detail));
  }
};
