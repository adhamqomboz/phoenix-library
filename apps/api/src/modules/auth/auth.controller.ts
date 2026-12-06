import type { Request, RequestHandler, Response } from "express";
import { decodeIdToken, generateCodeVerifier, generateState } from "arctic";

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
  await signedIn(res, 201, await auth.register(req.body, meta(req)));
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
  await auth.sendVerificationEmail(req.user!.id);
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

/** Only same-site paths, so the callback cannot be turned into an open redirect. */
function safeReturnPath(value: unknown) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/ar/reader";
}

export const googleStart: RequestHandler = (req, res) => {
  if (!google) throw new AppError(503, "GOOGLE_NOT_CONFIGURED", "Google sign-in is not available yet");
  const state = generateState();
  const verifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, verifier, GOOGLE_SCOPES);
  url.searchParams.set("prompt", "select_account");
  setOAuthCookies(res, { state, verifier, returnTo: safeReturnPath(req.query.returnTo) });
  res.redirect(url.toString());
};

export const googleCallback: RequestHandler = async (req, res) => {
  const returnTo = safeReturnPath(req.cookies?.[OAUTH_RETURN_COOKIE]);
  const locale = returnTo.startsWith("/en") ? "en" : "ar";
  const fail = (reason: string) => res.redirect(`${env.APP_URL}/${locale}/auth/login?error=${reason}`);

  const { code, state } = req.query;
  const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
  const verifier = req.cookies?.[OAUTH_VERIFIER_COOKIE];
  clearOAuthCookies(res);

  if (!google) return fail("google_unavailable");
  if (typeof code !== "string" || typeof state !== "string" || !expectedState || !verifier || state !== expectedState) {
    return fail("google_state");
  }

  try {
    const tokens = await google.validateAuthorizationCode(code, verifier);
    const claims = auth.googleClaimsSchema.parse(decodeIdToken(tokens.idToken()));
    const result = await auth.googleSignIn(claims, meta(req));
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    res.redirect(`${env.APP_URL}${returnTo}`);
  } catch (err) {
    req.log.warn({ err }, "Google sign-in failed");
    fail(err instanceof AppError && err.code === "ACCOUNT_DISABLED" ? "account_disabled" : "google_failed");
  }
};
