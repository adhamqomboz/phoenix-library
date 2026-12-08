import type { AppRole } from "@phoenix/shared";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { RequestHandler } from "express";

import { db } from "../db";
import { sessions, userRoles, users } from "../db/schema";
import { ACCESS_COOKIE } from "../lib/cookies";
import { AppError, forbidden, unauthorized } from "../lib/errors";
import { verifyAccessToken } from "../lib/tokens";

/**
 * Reads the signed-in user from the access cookie. The user and session are
 * re-checked in the database on every request, so disabling an account, changing
 * roles or signing out of all devices takes effect immediately.
 */
async function loadUser(token: string | undefined) {
  if (!token) return null;
  const claims = await verifyAccessToken(token);
  if (!claims) return "expired" as const;

  const [user] = await db
    .select({ id: users.id, email: users.email, isActive: users.isActive, emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, claims.userId));
  if (!user?.isActive || !user.emailVerifiedAt) return null;

  const [live] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.familyId, claims.sessionFamilyId),
        eq(sessions.userId, user.id),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!live) return null;

  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, user.id));
  return { id: user.id, email: user.email, roles: roles.map((r) => r.role), sessionFamilyId: claims.sessionFamilyId };
}

/** Requires a signed-in user. 401 TOKEN_EXPIRED tells the client to call /api/auth/refresh and retry. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const result = await loadUser(req.cookies?.[ACCESS_COOKIE]);
  if (result === "expired") return next(new AppError(401, "TOKEN_EXPIRED", "Session expired, refresh required"));
  if (!result) return next(unauthorized());
  req.user = result;
  next();
};

/** Like authenticate, but lets visitors through (req.user stays undefined). */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const result = await loadUser(req.cookies?.[ACCESS_COOKIE]);
  if (result && result !== "expired") req.user = result;
  next();
};

/** Use after authenticate. Passes when the user has at least one of the roles. */
export function requireRole(...roles: AppRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!req.user.roles.some((r) => roles.includes(r))) return next(forbidden());
    next();
  };
}
