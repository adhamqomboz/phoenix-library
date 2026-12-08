import type { AppRole } from "@phoenix/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import { auditLogs, bookCopies, books, userRoles } from "../src/db/schema";
import { setUploadBackend } from "../src/lib/cloudinary";
import { sentMails } from "../src/lib/mailer";
import { resetDb } from "./helpers/db";

const ORIGIN = "http://localhost:3000";
const app = createApp();

function browser() {
  const agent = request.agent(app);
  agent.set("Origin", ORIGIN);
  return agent;
}

async function createUserWithRole(email: string, roles: AppRole[]) {
  const agent = browser();
  const password = "password1234";
  const regRes = await agent.post("/api/auth/register").send({
    email,
    password,
    fullName: email.split("@")[0],
  });
  expect(regRes.status).toBe(201);
  const token = decodeURIComponent(sentMails.at(-1)!.text.match(/token=([^\s]+)/)![1]!);
  expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);
  const res = await agent.post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  const userId = res.body.user.id as string;
  if (!(roles.length === 1 && roles[0] === "reader")) {
    await db.delete(userRoles).where(eq(userRoles.userId, userId));
    await db.insert(userRoles).values(roles.map((role) => ({ userId, role })));
  }
  return { agent, userId };
}

beforeEach(async () => {
  await resetDb();
  sentMails.length = 0;
  setUploadBackend(undefined);
});
afterAll(() => pool.end());

describe("admin RBAC, circulation workflow, CSV export, and uploads", () => {
  it("enforces reader, librarian, and admin permissions", async () => {
    const reader = await createUserWithRole("reader@example.org", ["reader"]);
    const librarian = await createUserWithRole("lib@example.org", ["librarian"]);
    const admin = await createUserWithRole("admin@example.org", ["admin"]);

    expect((await reader.agent.get("/api/admin/stats")).status).toBe(403);
    expect((await reader.agent.get("/api/admin/books")).status).toBe(403);

    expect((await librarian.agent.get("/api/admin/stats")).status).toBe(200);
    expect((await librarian.agent.get("/api/admin/books")).status).toBe(200);
    // Librarian cannot access admin-only routes
    expect((await librarian.agent.get("/api/admin/users")).status).toBe(403);
    expect((await librarian.agent.get("/api/admin/settings")).status).toBe(403);
    expect((await librarian.agent.get("/api/admin/audit-logs")).status).toBe(403);

    // Admin reaches admin-only routes
    expect((await admin.agent.get("/api/admin/users")).status).toBe(200);
    expect((await admin.agent.get("/api/admin/settings")).status).toBe(200);
    expect((await admin.agent.get("/api/admin/audit-logs")).status).toBe(200);
  });

  it("handles full book creation, reservation approval, checkout, return, and audit logs", async () => {
    const reader = await createUserWithRole("reader2@example.org", ["reader"]);
    const librarian = await createUserWithRole("lib2@example.org", ["librarian"]);

    // Create book & copy via admin API
    const bookRes = await librarian.agent.post("/api/admin/books").send({
      slug: "gaza-memories",
      titleAr: "ذاكرة غزة",
      titleEn: "Gaza Memories",
      authorNameAr: "كاتب فلسطيني",
      authorNameEn: "Palestinian Writer",
      language: "ar",
    });
    expect(bookRes.status).toBe(201);
    const bookId = bookRes.body.id as string;

    const copyRes = await librarian.agent.post(`/api/admin/books/${bookId}/copies`).send({
      inventoryCode: "GM-01",
      shelfCode: "A1",
      condition: "good",
      status: "available",
    });
    expect(copyRes.status).toBe(201);
    const copyId = copyRes.body.id as string;

    // Reader reserves copy
    const resRes = await reader.agent.post("/api/reservations").send({ copyId, notes: "Morning pickup" });
    expect(resRes.status).toBe(201);
    const reservationId = resRes.body.id as string;

    // Librarian approves reservation -> sends email
    const approveRes = await librarian.agent.post(`/api/admin/reservations/${reservationId}/approve`);
    expect(approveRes.status).toBe(204);
    expect(sentMails.some((m) => m.to === "reader2@example.org")).toBe(true);

    // Librarian checks out reservation -> creates active loan & sets copy loaned
    const checkoutRes = await librarian.agent.post(`/api/admin/reservations/${reservationId}/checkout`).send({});
    expect(checkoutRes.status).toBe(201);
    const loanId = checkoutRes.body.id as string;

    const [loanedCopy] = await db.select().from(bookCopies).where(eq(bookCopies.id, copyId));
    expect(loanedCopy?.status).toBe("loaned");

    // Librarian records return -> sets copy available
    const returnRes = await librarian.agent.post(`/api/admin/loans/${loanId}/return`);
    expect(returnRes.status).toBe(204);

    const [returnedCopy] = await db.select().from(bookCopies).where(eq(bookCopies.id, copyId));
    expect(returnedCopy?.status).toBe("available");

    const logs = await db.select().from(auditLogs);
    const actions = logs.map((l) => l.action);
    expect(actions).toContain("create_book");
    expect(actions).toContain("approve_reservation");
    expect(actions).toContain("checkout_loan");
    expect(actions).toContain("return_loan");
  });

  it("exports CSV with UTF-8 BOM for Arabic Excel compatibility", async () => {
    const librarian = await createUserWithRole("csv@example.org", ["librarian"]);
    await db.insert(books).values({
      slug: "arabic-book",
      titleAr: "أدب المقاومة",
      titleEn: "Resistance Literature",
      authorNameAr: "غسان كنفاني",
      authorNameEn: "Ghassan Kanafani",
    });

    const csvRes = await librarian.agent.get("/api/admin/export/books");
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.text.startsWith("\uFEFF")).toBe(true);
    expect(csvRes.text).toContain("أدب المقاومة");
  });

  it("validates image uploads and deletes old Cloudinary image when replaced or deleted", async () => {
    const librarian = await createUserWithRole("up@example.org", ["librarian"]);
    const destroyed: string[] = [];
    let counter = 0;

    setUploadBackend({
      async uploadBuffer(_buffer, folder) {
        counter += 1;
        return {
          url: `https://res.cloudinary.com/demo/image/upload/v1/phoenix-dev/${folder}/img-${counter}.jpg`,
          publicId: `phoenix-dev/${folder}/img-${counter}`,
        };
      },
      async destroy(publicId) {
        destroyed.push(publicId);
      },
    });

    // Reject disallowed MIME type
    const badMime = await librarian.agent
      .post("/api/admin/uploads?folder=books")
      .attach("file", Buffer.from("hello"), { filename: "note.txt", contentType: "text/plain" });
    expect(badMime.status).toBe(400);

    // Upload valid PNG
    const ok1 = await librarian.agent
      .post("/api/admin/uploads?folder=books")
      .attach("file", Buffer.from([0x89, 0x50, 0x4e, 0x47]), { filename: "cover.png", contentType: "image/png" });
    expect(ok1.status).toBe(201);
    expect(ok1.body.publicId).toBe("phoenix-dev/books/img-1");

    const book = await librarian.agent.post("/api/admin/books").send({
      slug: "img-book",
      titleAr: "كتاب بصورة",
      titleEn: "Book With Cover",
      authorNameAr: "مؤلف",
      authorNameEn: "Author",
      coverUrl: ok1.body.url,
      coverPublicId: ok1.body.publicId,
    });
    expect(book.status).toBe(201);

    // Replace cover -> old publicId destroyed
    const ok2 = await librarian.agent
      .post("/api/admin/uploads?folder=books")
      .attach("file", Buffer.from([0x89, 0x50, 0x4e, 0x47]), { filename: "cover2.png", contentType: "image/png" });
    await librarian.agent.patch(`/api/admin/books/${book.body.id}`).send({
      coverUrl: ok2.body.url,
      coverPublicId: ok2.body.publicId,
    });
    expect(destroyed).toContain("phoenix-dev/books/img-1");

    // Delete book -> current publicId destroyed
    await librarian.agent.delete(`/api/admin/books/${book.body.id}`);
    expect(destroyed).toContain("phoenix-dev/books/img-2");
  });
});
