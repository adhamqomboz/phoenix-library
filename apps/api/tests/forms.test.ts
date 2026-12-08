import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import { contactMessages, donationRequests, partners, volunteerRequests } from "../src/db/schema";
import { resetDb } from "./helpers/db";

const ORIGIN = "http://localhost:3000";
const app = createApp();

function visitor() {
  const agent = request.agent(app);
  agent.set("Origin", ORIGIN);
  return agent;
}

beforeEach(async () => {
  await resetDb();
});
afterAll(() => pool.end());

describe("public visitor forms", () => {
  it("forces pending/inquiry/unread status on the server regardless of payload", async () => {
    const don = await visitor().post("/api/donations").send({
      donorName: "Tariq",
      email: "tariq@example.org",
      donationType: "books",
      quantity: 5,
      bookTitles: "Palestinian Poetry",
      status: "approved",
    });
    expect(don.status).toBe(201);
    expect(don.body.status).toBe("pending");

    const vol = await visitor().post("/api/volunteers").send({
      fullName: "Salma",
      email: "salma@example.org",
      skills: "Cataloging",
      status: "active",
    });
    expect(vol.status).toBe(201);
    expect(vol.body.status).toBe("pending");

    const partner = await visitor().post("/api/partners/inquiries").send({
      organizationName: "Cultural House",
      email: "house@example.org",
      websiteUrl: "https://example.org",
      status: "active",
      isPublic: true,
    });
    expect(partner.status).toBe(201);
    expect(partner.body.status).toBe("inquiry");

    const msg = await visitor().post("/api/contact").send({
      fullName: "Nadia",
      email: "nadia@example.org",
      subject: "Question",
      message: "Hello Phoenix Library",
      status: "replied",
    });
    expect(msg.status).toBe(201);
    expect(msg.body.status).toBe("unread");

    const [pRow] = await db.select().from(partners);
    expect(pRow?.isPublic).toBe(false);
    expect((await db.select().from(donationRequests)).length).toBe(1);
    expect((await db.select().from(volunteerRequests)).length).toBe(1);
    expect((await db.select().from(contactMessages)).length).toBe(1);
  });

  it("rejects honeypot-filled submissions and oversized fields", async () => {
    const botRes = await visitor().post("/api/contact").send({
      fullName: "Bot",
      email: "bot@example.org",
      subject: "Spam",
      message: "Buy things",
      fax: "123-456",
    });
    expect(botRes.status).toBe(422);

    const longRes = await visitor().post("/api/contact").send({
      fullName: "Valid Name",
      email: "user@example.org",
      subject: "Hi",
      message: "x".repeat(5001),
    });
    expect(longRes.status).toBe(422);
    expect(longRes.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("enforces form rate limit when enabled", async () => {
    process.env.ENABLE_RATE_LIMIT = "1";
    try {
      for (let i = 0; i < 5; i++) {
        const ok = await visitor().post("/api/contact").send({
          fullName: "Visitor",
          email: "v@example.org",
          subject: "Hello",
          message: "Message body",
        });
        expect(ok.status).toBe(201);
      }
      const blocked = await visitor().post("/api/contact").send({
        fullName: "Visitor",
        email: "v@example.org",
        subject: "Hello",
        message: "Message body",
      });
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("RATE_LIMITED");
    } finally {
      delete process.env.ENABLE_RATE_LIMIT;
    }
  });
});
