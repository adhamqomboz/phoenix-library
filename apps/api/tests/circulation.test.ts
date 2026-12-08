import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import { bookCopies, books, events, loans, reservations, siteSettings } from "../src/db/schema";
import { sentMails } from "../src/lib/mailer";
import { resetDb } from "./helpers/db";

const ORIGIN = "http://localhost:3000";
const app = createApp();

function browser() {
  const agent = request.agent(app);
  agent.set("Origin", ORIGIN);
  return agent;
}

async function createReader(email: string, fullName = "Reader") {
  const agent = browser();
  const password = "password1234";
  const regRes = await agent.post("/api/auth/register").send({
    email,
    password,
    fullName,
  });
  expect(regRes.status).toBe(201);
  const token = decodeURIComponent(sentMails.at(-1)!.text.match(/token=([^\s]+)/)![1]!);
  expect((await browser().post("/api/auth/verify-email").send({ token })).status).toBe(204);
  const res = await agent.post("/api/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  return { agent, userId: res.body.user.id as string };
}

beforeEach(async () => {
  await resetDb();
  sentMails.length = 0;
});
afterAll(() => pool.end());

describe("reader reservations, loans, favorites & events", () => {
  it("prevents reserving a rare book or unavailable copy", async () => {
    const { agent } = await createReader("r1@example.org");
    const [rareBook] = await db
      .insert(books)
      .values({
        slug: "rare-book",
        titleAr: "كتاب نادر",
        titleEn: "Rare Book",
        authorNameAr: "مؤلف",
        authorNameEn: "Author",
        isRare: true,
      })
      .returning();
    const [rareCopy] = await db
      .insert(bookCopies)
      .values({ bookId: rareBook!.id, inventoryCode: "R-001", status: "available" })
      .returning();

    const res = await agent.post("/api/reservations").send({ copyId: rareCopy!.id });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("RARE_BOOK");
  });

  it("enforces max_active_loans on reservations", async () => {
    const { agent, userId } = await createReader("r-limit@example.org");
    await db.insert(siteSettings).values({ key: "max_active_loans", value: { count: 1 } });

    const [book] = await db
      .insert(books)
      .values({
        slug: "book-limit",
        titleAr: "كتاب",
        titleEn: "Book",
        authorNameAr: "مؤلف",
        authorNameEn: "Author",
      })
      .returning();
    const [copy1, copy2] = await db
      .insert(bookCopies)
      .values([
        { bookId: book!.id, inventoryCode: "L-001", status: "loaned" },
        { bookId: book!.id, inventoryCode: "L-002", status: "available" },
      ])
      .returning();

    await db.insert(loans).values({
      bookId: book!.id,
      copyId: copy1!.id,
      userId,
      dueDate: new Date(Date.now() + 7 * 86_400_000),
      status: "active",
    });

    const res = await agent.post("/api/reservations").send({ copyId: copy2!.id });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("MAX_ACTIVE_LOANS");
  });

  it("allows only one winner when two readers concurrently reserve the last copy", async () => {
    const r1 = await createReader("c1@example.org", "One");
    const r2 = await createReader("c2@example.org", "Two");

    const [book] = await db
      .insert(books)
      .values({
        slug: "last-copy-book",
        titleAr: "النسخة الأخيرة",
        titleEn: "Last Copy",
        authorNameAr: "كاتب",
        authorNameEn: "Writer",
      })
      .returning();
    const [copy] = await db
      .insert(bookCopies)
      .values({ bookId: book!.id, inventoryCode: "C-LAST", status: "available" })
      .returning();

    const [res1, res2] = await Promise.all([
      r1.agent.post("/api/reservations").send({ copyId: copy!.id }),
      r2.agent.post("/api/reservations").send({ copyId: copy!.id }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const allRes = await db.select().from(reservations);
    expect(allRes).toHaveLength(1);

    const [updatedCopy] = await db.select().from(bookCopies).where(eq(bookCopies.id, copy!.id));
    expect(updatedCopy?.status).toBe("reserved");
  });

  it("cancels a reservation and returns the copy to available", async () => {
    const { agent } = await createReader("cancel@example.org");
    const [book] = await db
      .insert(books)
      .values({
        slug: "cancel-book",
        titleAr: "كتاب للإلغاء",
        titleEn: "Cancel Book",
        authorNameAr: "كاتب",
        authorNameEn: "Writer",
      })
      .returning();
    const [copy] = await db
      .insert(bookCopies)
      .values({ bookId: book!.id, inventoryCode: "CAN-1", status: "available" })
      .returning();

    const created = await agent.post("/api/reservations").send({ copyId: copy!.id });
    expect(created.status).toBe(201);

    const cancelled = await agent.post(`/api/reservations/${created.body.id}/cancel`);
    expect(cancelled.status).toBe(204);

    const [afterCopy] = await db.select().from(bookCopies).where(eq(bookCopies.id, copy!.id));
    expect(afterCopy?.status).toBe("available");
  });

  it("enforces renewal limit, overdue rejection, and waiting-reservation block", async () => {
    const { agent, userId } = await createReader("renew@example.org");
    const other = await createReader("other@example.org");

    await db.insert(siteSettings).values([
      { key: "max_renewals", value: { count: 1 } },
      { key: "borrowing_duration_days", value: { days: 14 } },
    ]);

    const [book] = await db
      .insert(books)
      .values({
        slug: "renew-book",
        titleAr: "كتاب التجديد",
        titleEn: "Renew Book",
        authorNameAr: "كاتب",
        authorNameEn: "Writer",
      })
      .returning();
    const [copy1, copy2] = await db
      .insert(bookCopies)
      .values([
        { bookId: book!.id, inventoryCode: "RN-1", status: "loaned" },
        { bookId: book!.id, inventoryCode: "RN-2", status: "available" },
      ])
      .returning();

    // Active loan due in 5 days
    const [loan] = await db
      .insert(loans)
      .values({
        bookId: book!.id,
        copyId: copy1!.id,
        userId,
        dueDate: new Date(Date.now() + 5 * 86_400_000),
        status: "active",
      })
      .returning();

    // First renewal succeeds
    const r1 = await agent.post(`/api/loans/${loan!.id}/renew`);
    expect(r1.status).toBe(200);
    expect(r1.body.renewalCount).toBe(1);

    // Second renewal fails (max_renewals = 1)
    const r2 = await agent.post(`/api/loans/${loan!.id}/renew`);
    expect(r2.status).toBe(422);
    expect(r2.body.error.code).toBe("MAX_RENEWALS");

    // Overdue loan rejected even if renewalCount = 0
    const [overdueLoan] = await db
      .insert(loans)
      .values({
        bookId: book!.id,
        copyId: copy2!.id,
        userId,
        checkedOutAt: new Date(Date.now() - 20 * 86_400_000),
        dueDate: new Date(Date.now() - 1 * 86_400_000),
        status: "active",
      })
      .returning();

    const rOverdue = await agent.post(`/api/loans/${overdueLoan!.id}/renew`);
    expect(rOverdue.status).toBe(422);
    expect(rOverdue.body.error.code).toBe("LOAN_OVERDUE");

    // Waiting reservation blocks renewal on a fresh active loan
    await db.insert(siteSettings).values({ key: "max_renewals", value: { count: 5 } }).onConflictDoUpdate({
      target: siteSettings.key,
      set: { value: { count: 5 } },
    });
    const [copy3] = await db
      .insert(bookCopies)
      .values({ bookId: book!.id, inventoryCode: "RN-3", status: "available" })
      .returning();
    const resOther = await other.agent.post("/api/reservations").send({ copyId: copy3!.id });
    expect(resOther.status).toBe(201);

    const rBlocked = await agent.post(`/api/loans/${loan!.id}/renew`);
    expect(rBlocked.status).toBe(409);
    expect(rBlocked.body.error.code).toBe("BOOK_HAS_RESERVATION");
  });

  it("enforces event capacity and prevents duplicate registrations", async () => {
    const r1 = await createReader("ev1@example.org", "Attendee One");
    const r2 = await createReader("ev2@example.org", "Attendee Two");

    const [ev] = await db
      .insert(events)
      .values({
        slug: "poetry-night",
        titleAr: "أمسية شعرية",
        titleEn: "Poetry Night",
        eventDate: new Date(Date.now() + 7 * 86_400_000),
        capacity: 1,
        status: "upcoming",
      })
      .returning();

    const ok = await r1.agent.post(`/api/events/${ev!.id}/register`).send({
      fullName: "Attendee One",
      email: "ev1@example.org",
    });
    expect(ok.status).toBe(201);

    // Duplicate email -> 409
    const dup = await r1.agent.post(`/api/events/${ev!.id}/register`).send({
      fullName: "Attendee One",
      email: "EV1@example.org",
    });
    expect(dup.status).toBe(409);

    // Capacity full -> 409
    const full = await r2.agent.post(`/api/events/${ev!.id}/register`).send({
      fullName: "Attendee Two",
      email: "ev2@example.org",
    });
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("EVENT_FULL");

    const myEv = await r1.agent.get("/api/me/events");
    expect(myEv.status).toBe(200);
    expect(myEv.body).toHaveLength(1);
  });

  it("manages favorites, profile, and notifications", async () => {
    const { agent } = await createReader("fav@example.org");
    const [book] = await db
      .insert(books)
      .values({
        slug: "fav-book",
        titleAr: "مفضل",
        titleEn: "Favorite",
        authorNameAr: "كاتب",
        authorNameEn: "Writer",
      })
      .returning();
    const [copy] = await db
      .insert(bookCopies)
      .values({ bookId: book!.id, inventoryCode: "FV-1", status: "available" })
      .returning();

    const addFav = await agent.post("/api/me/favorites").send({ bookId: book!.id });
    expect(addFav.status).toBe(201);
    expect((await agent.get("/api/me/favorites")).body).toHaveLength(1);

    const delFav = await agent.delete(`/api/me/favorites/${book!.id}`);
    expect(delFav.status).toBe(204);
    expect((await agent.get("/api/me/favorites")).body).toHaveLength(0);

    const patchProf = await agent.patch("/api/me/profile").send({
      fullName: "Updated Reader",
      phone: "0599123456",
      bio: "Loves literature",
      preferredLanguage: "en",
    });
    expect(patchProf.status).toBe(200);
    expect(patchProf.body.profile.fullName).toBe("Updated Reader");

    // Reservation creates a notification
    await agent.post("/api/reservations").send({ copyId: copy!.id });
    const notifs = await agent.get("/api/me/notifications");
    expect(notifs.body).toHaveLength(1);
    expect(notifs.body[0].isRead).toBe(false);

    await agent.patch(`/api/me/notifications/${notifs.body[0].id}/read`);
    const notifsAfter = await agent.get("/api/me/notifications");
    expect(notifsAfter.body[0].isRead).toBe(true);
  });
});
