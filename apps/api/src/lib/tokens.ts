import { createHash, randomBytes } from "node:crypto";

import { jwtVerify, SignJWT } from "jose";

import { env } from "../config/env";

const key = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const ISSUER = "phoenix-library";

/** 256-bit random token, URL-safe. Used for refresh tokens and email links. */
export const randomToken = () => randomBytes(32).toString("base64url");

/** Tokens are stored as SHA-256 hashes, so a database leak does not leak live tokens. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function signAccessToken(userId: string, sessionFamilyId: string) {
  return new SignJWT({ sid: sessionFamilyId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TOKEN_TTL}s`)
    .sign(key);
}

/** Returns the user and session ids, or null for a missing, forged or expired token. */
export async function verifyAccessToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, key, { issuer: ISSUER, algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
    return { userId: payload.sub, sessionFamilyId: payload.sid };
  } catch {
    return null;
  }
}
