import { randomUUID } from "node:crypto";

import type { EmailTokenType, Locale, MeResponse, RegisterResponse } from "@phoenix/shared";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { z } from "zod";

import { env } from "../../config/env";
import { db, type Tx } from "../../db";
import { emailTokens, profiles, sessions, userRoles, users } from "../../db/schema";
import { AppError, badRequest, conflict, unauthorized } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { resetPasswordMail, verifyEmailMail } from "../../lib/mail-templates";
import { sendMail } from "../../lib/mailer";
import { hashPassword, verifyPassword } from "../../lib/password";
import { hashToken, randomToken, signAccessToken } from "../../lib/tokens";

export interface ClientMeta {
  userAgent: string;
  ip: string;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

const HOUR = 3_600_000;
const EMAIL_TOKEN_TTL: Record<EmailTokenType, number> = { verify_email: 24 * HOUR, reset_password: HOUR };
/**
 * Two tabs may refresh at the same moment with the same token. A token replaced
 * this recently is treated as such a race, not as theft.
 */
const REFRESH_RACE_GRACE_MS = 30_000;

const invalidCredentials = () => new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
const invalidRefresh = () => new AppError(401, "INVALID_REFRESH_TOKEN", "Please sign in again");
const invalidEmailToken = () => new AppError(400, "INVALID_TOKEN", "This link is invalid or has expired");

// Verifying against a real hash when the email is unknown keeps the response
// time the same, so login cannot be used to discover which emails exist.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomToken()));

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

async function createSession(userId: string, meta: ClientMeta, familyId = randomUUID()): Promise<IssuedTokens> {
  const refreshToken = randomToken();
  await db.insert(sessions).values({
    userId,
    familyId,
    refreshTokenHash: hashToken(refreshToken),
    userAgent: meta.userAgent.slice(0, 500),
    ip: meta.ip,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * HOUR),
  });
  return { accessToken: await signAccessToken(userId, familyId), refreshToken };
}

export type RefreshResult =
  | { kind: "rotated"; userId: string; tokens: IssuedTokens }
  /** Another request rotated this token a moment ago; its new cookies are already on the way. */
  | { kind: "race"; userId: string };

/** Exchanges a refresh token for a new pair. The old token stops working. */
export async function refresh(refreshToken: string | undefined, meta: ClientMeta): Promise<RefreshResult> {
  if (!refreshToken) throw invalidRefresh();
  const now = new Date();

  const outcome = await db.transaction(async (tx) => {
    // Lock the row so two concurrent refreshes cannot both rotate it.
    const [row] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, hashToken(refreshToken)))
      .for("update");
    if (!row) return { kind: "invalid" as const };

    if (row.revokedAt) {
      if (!row.replacedById) return { kind: "invalid" as const }; // signed out
      if (now.getTime() - row.revokedAt.getTime() < REFRESH_RACE_GRACE_MS) {
        return { kind: "race" as const, userId: row.userId };
      }
      // A rotated token came back: it was stolen. End every session of this user.
      await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(eq(sessions.userId, row.userId), isNull(sessions.revokedAt)));
      return { kind: "reuse" as const, userId: row.userId };
    }

    if (row.expiresAt <= now) return { kind: "invalid" as const };

    const [user] = await tx
      .select({ isActive: users.isActive, emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, row.userId));
    if (!user?.isActive || !user.emailVerifiedAt) return { kind: "invalid" as const };

    const newToken = randomToken();
    const [created] = await tx
      .insert(sessions)
      .values({
        userId: row.userId,
        familyId: row.familyId,
        refreshTokenHash: hashToken(newToken),
        userAgent: meta.userAgent.slice(0, 500),
        ip: meta.ip,
        // Rotation does not extend the sign-in: it ends REFRESH_TOKEN_TTL_DAYS after login.
        expiresAt: row.expiresAt,
      })
      .returning({ id: sessions.id });
    await tx.update(sessions).set({ revokedAt: now, replacedById: created!.id }).where(eq(sessions.id, row.id));

    return { kind: "rotated" as const, userId: row.userId, familyId: row.familyId, refreshToken: newToken };
  });

  switch (outcome.kind) {
    case "rotated":
      return {
        kind: "rotated",
        userId: outcome.userId,
        tokens: {
          accessToken: await signAccessToken(outcome.userId, outcome.familyId),
          refreshToken: outcome.refreshToken,
        },
      };
    case "race":
      return outcome;
    case "reuse":
      logger.warn({ userId: outcome.userId, ip: meta.ip }, "Refresh token reuse detected: all sessions revoked");
      throw invalidRefresh();
    default:
      throw invalidRefresh();
  }
}

/** Ends the sign-in the refresh token belongs to (all its rotated tokens). */
export async function logout(refreshToken: string | undefined, sessionFamilyId?: string) {
  let familyId = sessionFamilyId;
  if (!familyId && refreshToken) {
    const [row] = await db
      .select({ familyId: sessions.familyId })
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, hashToken(refreshToken)));
    familyId = row?.familyId;
  }
  if (!familyId) return;
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.familyId, familyId), isNull(sessions.revokedAt)));
}

export async function logoutAll(userId: string) {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

// ---------------------------------------------------------------------------
// Current user
// ---------------------------------------------------------------------------

export async function getMe(userId: string): Promise<MeResponse> {
  const [row] = await db
    .select({ user: users, profile: profiles })
    .from(users)
    .leftJoin(profiles, eq(profiles.id, users.id))
    .where(eq(users.id, userId));
  if (!row) throw unauthorized();
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));

  const { user, profile } = row;
  return {
    user: {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      hasPassword: user.passwordHash !== null,
      hasGoogle: user.googleId !== null,
      createdAt: user.createdAt.toISOString(),
    },
    profile: {
      fullName: profile?.fullName ?? "",
      phone: profile?.phone ?? "",
      bio: profile?.bio ?? "",
      preferredLanguage: profile?.preferredLanguage ?? "ar",
    },
    roles: roles.map((r) => r.role),
  };
}

// ---------------------------------------------------------------------------
// Register and login
// ---------------------------------------------------------------------------

export async function register(input: {
  email: string;
  password: string;
  fullName: string;
  preferredLanguage: Locale;
}): Promise<RegisterResponse> {
  const passwordHash = await hashPassword(input.password);

  const userId = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email: input.email, passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!user) throw conflict("An account with this email already exists", "EMAIL_TAKEN");

    await tx
      .insert(profiles)
      .values({ id: user.id, fullName: input.fullName, preferredLanguage: input.preferredLanguage });
    await tx.insert(userRoles).values({ userId: user.id, role: "reader" });
    return user.id;
  });

  await sendVerificationEmail(userId);
  return { email: input.email, verificationRequired: true };
}

export async function login(input: { email: string; password: string }, meta: ClientMeta) {
  const [user] = await db.select().from(users).where(eq(users.email, input.email));

  if (!user?.passwordHash) {
    await verifyPassword(await getDummyHash(), input.password);
    throw invalidCredentials();
  }
  if (!(await verifyPassword(user.passwordHash, input.password))) throw invalidCredentials();
  if (!user.isActive) throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled");
  if (!user.emailVerifiedAt) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Please verify your email address before signing in");
  }

  return { userId: user.id, tokens: await createSession(user.id, meta) };
}

// ---------------------------------------------------------------------------
// Email links (verification and password reset)
// ---------------------------------------------------------------------------

async function issueEmailToken(userId: string, type: EmailTokenType) {
  const token = randomToken();
  await db.transaction(async (tx) => {
    // Only the newest link of each kind works.
    await tx
      .delete(emailTokens)
      .where(and(eq(emailTokens.userId, userId), eq(emailTokens.type, type), isNull(emailTokens.usedAt)));
    await tx.insert(emailTokens).values({
      userId,
      type,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL[type]),
    });
  });
  return token;
}

async function mailTarget(userId: string) {
  const [row] = await db
    .select({ email: users.email, verifiedAt: users.emailVerifiedAt, lang: profiles.preferredLanguage })
    .from(users)
    .leftJoin(profiles, eq(profiles.id, users.id))
    .where(eq(users.id, userId));
  return row ? { email: row.email, verified: row.verifiedAt !== null, locale: (row.lang ?? "ar") as Locale } : null;
}

export async function sendVerificationEmail(userId: string) {
  const target = await mailTarget(userId);
  if (!target || target.verified) return;
  const token = await issueEmailToken(userId, "verify_email");
  sendMail(verifyEmailMail(target.email, target.locale, token));
}

/** Always succeeds from the caller's point of view, so it cannot reveal which emails exist. */
export async function resendVerification(email: string) {
  const [user] = await db
    .select({ id: users.id, isActive: users.isActive, verifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.email, email));
  if (!user?.isActive || user.verifiedAt) return;
  await sendVerificationEmail(user.id);
}

/** Marks the token used and returns its user, or throws INVALID_TOKEN. */
async function consumeEmailToken(tx: Tx, token: string, type: EmailTokenType) {
  const [row] = await tx
    .update(emailTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(emailTokens.tokenHash, hashToken(token)),
        eq(emailTokens.type, type),
        isNull(emailTokens.usedAt),
        gt(emailTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: emailTokens.userId });
  if (!row) throw invalidEmailToken();
  return row.userId;
}

export async function verifyEmail(token: string) {
  await db.transaction(async (tx) => {
    const userId = await consumeEmailToken(tx, token, "verify_email");
    await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  });
}

/** Always succeeds from the caller's point of view, so it cannot reveal which emails exist. */
export async function forgotPassword(email: string) {
  const [user] = await db.select({ id: users.id, isActive: users.isActive }).from(users).where(eq(users.email, email));
  if (!user?.isActive) return;
  const target = await mailTarget(user.id);
  const token = await issueEmailToken(user.id, "reset_password");
  sendMail(resetPasswordMail(email, target?.locale ?? "ar", token));
}

export async function resetPassword(token: string, password: string) {
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const userId = await consumeEmailToken(tx, token, "reset_password");
    const now = new Date();
    // Opening the mailed link proves the address, so the email counts as verified too.
    const [user] = await tx.select({ verifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, userId));
    await tx
      .update(users)
      .set({ passwordHash, emailVerifiedAt: user?.verifiedAt ?? now })
      .where(eq(users.id, userId));
    // Whoever knew the old password is signed out everywhere.
    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  });
}

export async function changePassword(
  userId: string,
  currentSessionFamilyId: string,
  input: { currentPassword?: string; newPassword: string },
) {
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!user) throw unauthorized();

  if (user.passwordHash) {
    const ok = input.currentPassword ? await verifyPassword(user.passwordHash, input.currentPassword) : false;
    if (!ok) throw badRequest("The current password is incorrect");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
    // Keep this device signed in; sign out every other one.
    await tx
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(sessions.userId, userId), ne(sessions.familyId, currentSessionFamilyId), isNull(sessions.revokedAt)),
      );
  });
}

// ---------------------------------------------------------------------------
// Google
// ---------------------------------------------------------------------------

export const googleClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.email().transform((e) => e.toLowerCase()),
  email_verified: z.boolean(),
  name: z.string().optional(),
  locale: z.string().optional(),
});
export type GoogleClaims = z.infer<typeof googleClaimsSchema>;

/**
 * Signs in with a Google account: by Google id, else by linking the account
 * that has the same email, else by creating a new reader.
 */
export async function googleSignIn(claims: GoogleClaims, meta: ClientMeta) {
  if (!claims.email_verified) throw badRequest("Your Google email address is not verified");

  const user = await db.transaction(async (tx) => {
    const [byGoogle] = await tx.select().from(users).where(eq(users.googleId, claims.sub));
    if (byGoogle) return byGoogle;

    const [byEmail] = await tx.select().from(users).where(eq(users.email, claims.email));
    if (byEmail) {
      // If the email was never verified, the existing password may belong to
      // someone who registered with an address they do not own. Drop it, and
      // sign out their sessions, before handing the account to its real owner.
      const takeover = byEmail.emailVerifiedAt === null && byEmail.passwordHash !== null;
      const now = new Date();
      await tx
        .update(users)
        .set({
          googleId: claims.sub,
          emailVerifiedAt: byEmail.emailVerifiedAt ?? now,
          ...(takeover ? { passwordHash: null } : {}),
        })
        .where(eq(users.id, byEmail.id));
      if (takeover) {
        await tx
          .update(sessions)
          .set({ revokedAt: now })
          .where(and(eq(sessions.userId, byEmail.id), isNull(sessions.revokedAt)));
      }
      return byEmail;
    }

    const [created] = await tx
      .insert(users)
      .values({ email: claims.email, googleId: claims.sub, emailVerifiedAt: new Date() })
      .returning();
    await tx.insert(profiles).values({
      id: created!.id,
      fullName: (claims.name ?? "").slice(0, 150),
      preferredLanguage: claims.locale?.startsWith("en") ? "en" : "ar",
    });
    await tx.insert(userRoles).values({ userId: created!.id, role: "reader" });
    return created!;
  });

  if (!user.isActive) throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled");
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, user.id));
  return { userId: user.id, roles: roles.map((r) => r.role), tokens: await createSession(user.id, meta) };
}
