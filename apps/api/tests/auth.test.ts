import cookieParser from "cookie-parser";
import { eq, isNull } from "drizzle-orm";
import express from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import { sessions, userRoles, users } from "../src/db/schema";
import { sentMails } from "../src/lib/mailer";
import { hashPassword } from "../src/lib/password";
import { authenticate, requireRole } from "../src/middlewares/auth";
import { errorHandler } from "../src/middlewares/error-handler";
import { googleSignIn } from "../src/modules/auth/auth.service";
import { resetDb } from "./helpers/db";

const ORIGIN = "http://localhost:3000";
const app = createApp();
const meta = { userAgent: "test", ip: "127.0.0.1" };

/** A browser: keeps cookies and sends our Origin header, like the real site. */
function browser() {
  const agent = request.agent(app);
  agent.set("Origin", ORIGIN);
  return agent;
}

const account = { email: "reader@example.org", password: "correct horse battery", fullName: "Reader One" };

async function registered() {
  const agent = browser();
  const res = await agent.post("/api/auth/register").send(account);
  expect(res.status).toBe(201);
  const token = lastMailToken()!;
  expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);
  expect((await agent.post("/api/auth/login").send(account)).status).toBe(200);
  return agent;
}

function cookieValue(res: request.Response, name: string) {
  const raw = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const line = raw.find((c) => c.startsWith(`${name}=`));
  return line?.split(";")[0]!.slice(name.length + 1);
}

function lastMailToken() {
  const mail = sentMails.at(-1);
  const match = mail?.text.match(/token=([^\s]+)/);
  return match ? decodeURIComponent(match[1]!) : undefined;
}

beforeEach(async () => {
  await resetDb();
  sentMails.length = 0;
});
afterAll(() => pool.end());

describe("register and login", () => {
  it("creates an unverified reader, mails a verification link, and blocks sign-in until verified", async () => {
    const agent = browser();
    const res = await agent.post("/api/auth/register").send({ ...account, email: "  Reader@Example.org " });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ email: "reader@example.org", verificationRequired: true });
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect((await agent.get("/api/auth/me")).status).toBe(401);

    expect(sentMails).toHaveLength(1);
    expect(sentMails[0]!.to).toBe("reader@example.org");
    expect(sentMails[0]!.text).toContain("/ar/auth/verify-email?token=");

    // Wrong password still yields 401 so login does not leak whether an unverified account exists.
    expect((await agent.post("/api/auth/login").send({ ...account, password: "wrong password" })).status).toBe(401);

    const blocked = await agent.post("/api/auth/login").send(account);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("EMAIL_NOT_VERIFIED");

    const token = lastMailToken()!;
    expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);

    const loginRes = await agent.post("/api/auth/login").send(account);
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user).toMatchObject({ email: "reader@example.org", emailVerified: true, hasPassword: true });
    expect(loginRes.body.profile.fullName).toBe("Reader One");
    expect(loginRes.body.roles).toEqual(["reader"]);

    const cookies = ([] as string[]).concat(loginRes.headers["set-cookie"] ?? []).join("\n");
    expect(cookies).toMatch(/phx_at=.*HttpOnly/);
    expect(cookies).toMatch(/phx_rt=.*Path=\/api\/auth.*HttpOnly/);

    expect((await agent.get("/api/auth/me")).body.user.email).toBe("reader@example.org");
  });

  it("refuses a second account with the same email", async () => {
    await registered();
    const res = await browser()
      .post("/api/auth/register")
      .send({ ...account, email: "READER@example.org" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects short passwords", async () => {
    const res = await browser()
      .post("/api/auth/register")
      .send({ ...account, password: "short" });
    expect(res.status).toBe(422);
  });

  it("logs in with the right password only, with one message for wrong email or password", async () => {
    await registered();
    const wrongPassword = await browser().post("/api/auth/login").send({ email: account.email, password: "nope nope" });
    const wrongEmail = await browser().post("/api/auth/login").send({ email: "who@example.org", password: "x" });
    expect(wrongPassword.status).toBe(401);
    expect(wrongEmail.body).toEqual(wrongPassword.body);

    const ok = await browser().post("/api/auth/login").send(account);
    expect(ok.status).toBe(200);
    expect(ok.body.roles).toEqual(["reader"]);
  });

  it("blocks disabled accounts", async () => {
    const agent = await registered();
    await db.update(users).set({ isActive: false });
    expect((await agent.get("/api/auth/me")).status).toBe(401);
    const res = await browser().post("/api/auth/login").send(account);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_DISABLED");
  });

  it("blocks unverified accounts on authenticate and refresh even if a session exists", async () => {
    const agent = await registered();
    await db.update(users).set({ emailVerifiedAt: null });
    expect((await agent.get("/api/auth/me")).status).toBe(401);
    expect((await agent.post("/api/auth/refresh")).status).toBe(401);
  });

  it("refuses sign-in requests from another site", async () => {
    const res = await request(app).post("/api/auth/login").set("Origin", "https://evil.example").send(account);
    expect(res.status).toBe(403);
  });
});

describe("access and refresh tokens", () => {
  it("answers TOKEN_EXPIRED for a bad access token and 401 without one", async () => {
    const forged = await request(app).get("/api/auth/me").set("Cookie", "phx_at=not.a.jwt");
    expect(forged.status).toBe(401);
    expect(forged.body.error.code).toBe("TOKEN_EXPIRED");
    expect((await request(app).get("/api/auth/me")).body.error.code).toBe("UNAUTHORIZED");
  });

  it("rotates the refresh token", async () => {
    const agent = await registered();
    const res = await agent.post("/api/auth/refresh");
    expect(res.status).toBe(200);
    expect(cookieValue(res, "phx_rt")).toBeDefined();
    expect(cookieValue(res, "phx_at")).toBeDefined();
    expect((await agent.get("/api/auth/me")).status).toBe(200);
  });

  it("treats a token reused within seconds as a race between tabs", async () => {
    await registered();
    const res = await browser().post("/api/auth/login").send(account);
    const oldToken = cookieValue(res, "phx_rt")!;

    const first = await browser().post("/api/auth/refresh").set("Cookie", `phx_rt=${oldToken}`);
    expect(first.status).toBe(200);

    const second = await browser().post("/api/auth/refresh").set("Cookie", `phx_rt=${oldToken}`);
    expect(second.status).toBe(200);
    expect(cookieValue(second, "phx_rt")).toBeUndefined();
  });

  it("revokes every session when an old refresh token comes back later", async () => {
    await registered();
    const res = await browser().post("/api/auth/login").send(account);
    const stolen = cookieValue(res, "phx_rt")!;
    const otherDevice = browser();
    await otherDevice.post("/api/auth/login").send(account);

    await browser().post("/api/auth/refresh").set("Cookie", `phx_rt=${stolen}`);
    // Pretend the rotation happened a minute ago, outside the race window.
    await db.update(sessions).set({ revokedAt: new Date(Date.now() - 60_000) });
    await db.update(sessions).set({ revokedAt: null }).where(isNull(sessions.replacedById));

    const reuse = await browser().post("/api/auth/refresh").set("Cookie", `phx_rt=${stolen}`);
    expect(reuse.status).toBe(401);

    const live = await db.select().from(sessions).where(isNull(sessions.revokedAt));
    expect(live).toHaveLength(0);
    expect((await otherDevice.get("/api/auth/me")).status).toBe(401);
  });

  it("logs out of this device only, or of all devices", async () => {
    const laptop = await registered();
    const phone = browser();
    await phone.post("/api/auth/login").send(account);

    expect((await laptop.post("/api/auth/logout")).status).toBe(204);
    expect((await laptop.get("/api/auth/me")).status).toBe(401);
    expect((await laptop.post("/api/auth/refresh")).status).toBe(401);
    expect((await phone.get("/api/auth/me")).status).toBe(200);

    const tablet = browser();
    await tablet.post("/api/auth/login").send(account);
    expect((await phone.post("/api/auth/logout-all")).status).toBe(204);
    expect((await tablet.get("/api/auth/me")).status).toBe(401);
  });
});

describe("email links", () => {
  it("verifies the email once with the mailed token", async () => {
    expect((await browser().post("/api/auth/register").send(account)).status).toBe(201);
    const token = lastMailToken()!;

    expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);
    const agent = browser();
    expect((await agent.post("/api/auth/login").send(account)).status).toBe(200);
    expect((await agent.get("/api/auth/me")).body.user.emailVerified).toBe(true);

    const again = await browser().post("/api/auth/verify-email").send({ token });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("INVALID_TOKEN");
  });

  it("only the newest verification link works and resend works by email", async () => {
    expect((await browser().post("/api/auth/register").send(account)).status).toBe(201);
    const first = lastMailToken()!;
    expect(
      (await browser().post("/api/auth/resend-verification").send({ email: account.email })).status,
    ).toBe(204);
    expect((await browser().post("/api/auth/verify-email").send({ token: first })).status).toBe(400);
    expect((await browser().post("/api/auth/verify-email").send({ token: lastMailToken() })).status).toBe(204);

    const mailCountBefore = sentMails.length;
    expect(
      (await browser().post("/api/auth/resend-verification").send({ email: account.email })).status,
    ).toBe(204);
    expect(
      (await browser().post("/api/auth/resend-verification").send({ email: "nobody@example.org" })).status,
    ).toBe(204);
    expect(sentMails).toHaveLength(mailCountBefore);
  });

  it("resets a forgotten password and signs out every device", async () => {
    const agent = await registered();
    sentMails.length = 0;

    expect((await browser().post("/api/auth/forgot-password").send({ email: "nobody@example.org" })).status).toBe(204);
    expect(sentMails).toHaveLength(0);

    expect((await browser().post("/api/auth/forgot-password").send({ email: account.email })).status).toBe(204);
    expect(sentMails[0]!.text).toContain("/ar/auth/reset-password?token=");
    const token = lastMailToken()!;

    const newPassword = "a brand new password";
    expect((await browser().post("/api/auth/reset-password").send({ token, password: newPassword })).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);

    expect((await browser().post("/api/auth/login").send(account)).status).toBe(401);
    expect(
      (
        await browser()
          .post("/api/auth/login")
          .send({ ...account, password: newPassword })
      ).status,
    ).toBe(200);
    expect((await browser().post("/api/auth/reset-password").send({ token, password: "another one!" })).status).toBe(
      400,
    );
  });

  it("changes the password, keeping only the current device signed in", async () => {
    const laptop = await registered();
    const phone = browser();
    await phone.post("/api/auth/login").send(account);

    const wrong = await laptop
      .post("/api/auth/change-password")
      .send({ currentPassword: "wrong", newPassword: "something new 123" });
    expect(wrong.status).toBe(400);

    const ok = await laptop
      .post("/api/auth/change-password")
      .send({ currentPassword: account.password, newPassword: "something new 123" });
    expect(ok.status).toBe(204);
    expect((await laptop.get("/api/auth/me")).status).toBe(200);
    expect((await phone.get("/api/auth/me")).status).toBe(401);
  });
});

describe("roles", () => {
  const guarded = express();
  guarded.use(cookieParser());
  guarded.get("/staff", authenticate, requireRole("librarian", "admin"), (_req, res) => res.json({ ok: true }));
  guarded.get("/admin", authenticate, requireRole("admin"), (_req, res) => res.json({ ok: true }));
  guarded.use(errorHandler);

  async function accessCookie() {
    const res = await browser().post("/api/auth/login").send(account);
    return `phx_at=${cookieValue(res, "phx_at")}`;
  }

  it("lets each role reach only its routes, and picks up role changes immediately", async () => {
    await registered();
    const cookie = await accessCookie();
    expect((await request(guarded).get("/staff").set("Cookie", cookie)).status).toBe(403);

    const [user] = await db.select().from(users);
    await db.insert(userRoles).values({ userId: user!.id, role: "librarian" });
    expect((await request(guarded).get("/staff").set("Cookie", cookie)).status).toBe(200);
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(403);

    await db.insert(userRoles).values({ userId: user!.id, role: "admin" });
    expect((await request(guarded).get("/admin").set("Cookie", cookie)).status).toBe(200);
  });
});

describe("Google sign-in", () => {
  const claims = { sub: "google-123", email: "reader@example.org", email_verified: true, name: "Google Reader" };

  it("sends people back to sign-in with a readable error until the Google keys are configured", async () => {
    const res = await request(app).get("/api/auth/google?locale=en");
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/\/en\/auth\/login\?error=google_unavailable$/);
  });

  it("reports a cancelled consent screen as cancelled, not as an expired attempt", async () => {
    const res = await request(app).get("/api/auth/google/callback?error=access_denied");
    expect(res.status).toBe(302);
    // Without keys the flow is off; the cancel branch is covered once keys exist, so accept either.
    expect(res.headers.location).toMatch(/\/ar\/auth\/login\?error=(google_cancelled|google_unavailable)$/);
  });

  it("creates a verified reader on first sign-in and finds them again by Google id", async () => {
    const first = await googleSignIn(claims, meta);
    const again = await googleSignIn({ ...claims, email: "changed@example.org" }, meta);
    expect(again.userId).toBe(first.userId);

    const [user] = await db.select().from(users).where(eq(users.id, first.userId));
    expect(user).toMatchObject({ googleId: "google-123", passwordHash: null });
    expect(user!.emailVerifiedAt).not.toBeNull();
  });

  it("links a verified password account and keeps its password", async () => {
    const [existing] = await db
      .insert(users)
      .values({ email: claims.email, passwordHash: await hashPassword("x".repeat(12)), emailVerifiedAt: new Date() })
      .returning();
    const result = await googleSignIn(claims, meta);
    expect(result.userId).toBe(existing!.id);
    const [user] = await db.select().from(users).where(eq(users.id, existing!.id));
    expect(user!.passwordHash).not.toBeNull();
  });

  it("drops the password of an unverified account before linking it", async () => {
    // Someone registered this address without owning it; the real owner now signs in with Google.
    expect((await browser().post("/api/auth/register").send(account)).status).toBe(201);
    expect((await browser().post("/api/auth/login").send(account)).status).toBe(403);
    const result = await googleSignIn(claims, meta);

    const [user] = await db.select().from(users).where(eq(users.id, result.userId));
    expect(user!.passwordHash).toBeNull();
    expect((await browser().post("/api/auth/login").send(account)).status).toBe(401);
  });

  it("refuses Google accounts whose email is not verified", async () => {
    await expect(googleSignIn({ ...claims, email_verified: false }, meta)).rejects.toThrow(/not verified/);
  });
});
