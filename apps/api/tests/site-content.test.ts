import type { AppRole } from "@phoenix/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import { auditLogs, userRoles } from "../src/db/schema";
import { sentMails } from "../src/lib/mailer";
import { clearSiteContentCache } from "../src/modules/site/site-content.service";
import { resetDb } from "./helpers/db";

const ORIGIN = "http://localhost:3000";
const app = createApp();

function browser() {
  const agent = request.agent(app);
  agent.set("Origin", ORIGIN);
  return agent;
}

async function signedIn(email: string, roles: AppRole[]) {
  const agent = browser();
  const password = "password1234";
  expect((await agent.post("/api/auth/register").send({ email, password, fullName: "Staff" })).status).toBe(201);
  const token = decodeURIComponent(sentMails.at(-1)!.text.match(/token=([^\s]+)/)![1]!);
  expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);
  const res = await agent.post("/api/auth/login").send({ email, password });
  const userId = res.body.user.id as string;
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  await db.insert(userRoles).values(roles.map((role) => ({ userId, role })));
  return agent;
}

const body = {
  text: { ar: { "home.title": "عنوان جديد", "about.lead": "  " }, en: { "home.title": "A new title" } },
  images: { childrenHall: "https://res.cloudinary.com/demo/image/upload/hall.jpg" },
};

beforeEach(async () => {
  await resetDb();
  clearSiteContentCache();
  sentMails.length = 0;
});
afterAll(() => pool.end());

describe("site content", () => {
  it("is empty until an admin saves overrides, then serves them publicly", async () => {
    const empty = await browser().get("/api/site-content");
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ text: { ar: {}, en: {} }, images: {}, updatedAt: null });

    const admin = await signedIn("admin@example.org", ["admin"]);
    const saved = await admin.put("/api/admin/site-content").send(body);
    expect(saved.status).toBe(200);
    // Blank values mean "use the default", so they are not stored.
    expect(saved.body.text.ar).toEqual({ "home.title": "عنوان جديد" });
    expect(saved.body.images).toEqual(body.images);
    expect(saved.body.updatedAt).toEqual(expect.any(String));

    const pub = await browser().get("/api/site-content");
    expect(pub.body.text.en).toEqual({ "home.title": "A new title" });

    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.action, "update_site_content"));
    expect(log!.details).toEqual({ changed: { ar: ["home.title"], en: ["home.title"], images: ["childrenHall"] } });

    // It stays out of the regular settings map.
    const settings = await admin.get("/api/admin/settings");
    expect(settings.status).toBe(200);
    expect(settings.body).not.toHaveProperty("site_content");
  });

  it("is admin-only and validates keys and image URLs", async () => {
    const librarian = await signedIn("lib@example.org", ["librarian"]);
    expect((await librarian.put("/api/admin/site-content").send(body)).status).toBe(403);
    expect((await browser().put("/api/admin/site-content").send(body)).status).toBe(401);

    const admin = await signedIn("admin2@example.org", ["admin"]);
    const badKey = await admin.put("/api/admin/site-content").send({ ...body, text: { ar: { "bad key!": "x" }, en: {} } });
    expect(badKey.status).toBe(422);
    const badUrl = await admin.put("/api/admin/site-content").send({ ...body, images: { logo: "javascript:alert(1)" } });
    expect(badUrl.status).toBe(422);
  });

  it("keeps preview drafts apart from the published content", async () => {
    const token = "6f1c2a3b-4d5e-4f60-8a1b-2c3d4e5f6a7b";
    const admin = await signedIn("admin3@example.org", ["admin"]);

    expect((await browser().get(`/api/site-content/preview/${token}`)).status).toBe(404);
    expect((await admin.put(`/api/admin/site-content/preview/${token}`).send(body)).status).toBe(204);

    const preview = await browser().get(`/api/site-content/preview/${token}`);
    expect(preview.status).toBe(200);
    expect(preview.body.text.ar).toEqual({ "home.title": "عنوان جديد" });
    expect(preview.body.images).toEqual(body.images);

    // Nothing was published or audited.
    expect((await browser().get("/api/site-content")).body.text.ar).toEqual({});
    expect(await db.select().from(auditLogs).where(eq(auditLogs.action, "update_site_content"))).toHaveLength(0);

    expect((await admin.delete(`/api/admin/site-content/preview/${token}`)).status).toBe(204);
    expect((await browser().get(`/api/site-content/preview/${token}`)).status).toBe(404);
  });

  it("only lets admins write previews, under a UUID token", async () => {
    const token = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
    const librarian = await signedIn("lib2@example.org", ["librarian"]);
    expect((await librarian.put(`/api/admin/site-content/preview/${token}`).send(body)).status).toBe(403);
    expect((await browser().put(`/api/admin/site-content/preview/${token}`).send(body)).status).toBe(401);

    const admin = await signedIn("admin4@example.org", ["admin"]);
    expect((await admin.put("/api/admin/site-content/preview/not-a-uuid").send(body)).status).toBe(422);
    expect((await browser().get("/api/site-content/preview/not-a-uuid")).status).toBe(404);
  });
});
