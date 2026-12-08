import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db, pool } from "../src/db";
import { bookCopies, books, events, loans, notifications, profiles, reservations, users } from "../src/db/schema";
import { runDailyJobs } from "../src/jobs/scheduler";
import { sentMails } from "../src/lib/mailer";
import { hashPassword } from "../src/lib/password";
import { resetDb } from "./helpers/db";

const DAY_MS = 86_400_000;

beforeEach(async () => {
  await resetDb();
  sentMails.length = 0;
});
afterAll(() => pool.end());

describe("scheduled daily jobs", () => {
  it("marks overdue loans, cancels expired approved reservations, sends reminders, and completes past events", async () => {
    const now = new Date();
    const [user] = await db
      .insert(users)
      .values({ email: "jobreader@example.org", passwordHash: await hashPassword("password1234") })
      .returning();
    await db.insert(profiles).values({ id: user!.id, fullName: "Job Reader", preferredLanguage: "en" });

    const [book] = await db
      .insert(books)
      .values({
        slug: "job-book",
        titleAr: "كتاب المهام",
        titleEn: "Job Book",
        authorNameAr: "كاتب",
        authorNameEn: "Writer",
      })
      .returning();

    const [copyOverdue, copySoon, copyRes] = await db
      .insert(bookCopies)
      .values([
        { bookId: book!.id, inventoryCode: "JB-1", status: "loaned" },
        { bookId: book!.id, inventoryCode: "JB-2", status: "loaned" },
        { bookId: book!.id, inventoryCode: "JB-3", status: "reserved" },
      ])
      .returning();

    // 1. Overdue loan
    const [overdueLoan] = await db
      .insert(loans)
      .values({
        bookId: book!.id,
        copyId: copyOverdue!.id,
        userId: user!.id,
        checkedOutAt: new Date(now.getTime() - 20 * DAY_MS),
        dueDate: new Date(now.getTime() - 1 * DAY_MS),
        status: "active",
      })
      .returning();

    // 2. Loan due in 1 day (should get reminder)
    const [soonLoan] = await db
      .insert(loans)
      .values({
        bookId: book!.id,
        copyId: copySoon!.id,
        userId: user!.id,
        checkedOutAt: new Date(now.getTime() - 13 * DAY_MS),
        dueDate: new Date(now.getTime() + 1 * DAY_MS),
        status: "active",
      })
      .returning();

    // 3. Expired approved reservation
    const [expiredRes] = await db
      .insert(reservations)
      .values({
        bookId: book!.id,
        copyId: copyRes!.id,
        userId: user!.id,
        status: "approved",
        approvedAt: new Date(now.getTime() - 5 * DAY_MS),
        expiresAt: new Date(now.getTime() - 1 * DAY_MS),
      })
      .returning();

    // 4. Past upcoming event
    const [pastEvent] = await db
      .insert(events)
      .values({
        slug: "past-event",
        titleAr: "فعالية سابقة",
        titleEn: "Past Event",
        eventDate: new Date(now.getTime() - 2 * DAY_MS),
        status: "upcoming",
      })
      .returning();

    const summary = await runDailyJobs(now);
    expect(summary.overdue).toBe(1);
    expect(summary.cancelled).toBe(1);
    expect(summary.reminders).toBe(1);
    expect(summary.completedEvents).toBe(1);

    const [l1] = await db.select().from(loans).where(eq(loans.id, overdueLoan!.id));
    expect(l1?.status).toBe("overdue");

    const [l2] = await db.select().from(loans).where(eq(loans.id, soonLoan!.id));
    expect(l2?.reminderSentAt).not.toBeNull();

    const [r1] = await db.select().from(reservations).where(eq(reservations.id, expiredRes!.id));
    expect(r1?.status).toBe("cancelled");

    const [c3] = await db.select().from(bookCopies).where(eq(bookCopies.id, copyRes!.id));
    expect(c3?.status).toBe("available");

    const [e1] = await db.select().from(events).where(eq(events.id, pastEvent!.id));
    expect(e1?.status).toBe("completed");

    // Notifications & emails sent
    const notifs = await db.select().from(notifications).where(eq(notifications.userId, user!.id));
    expect(notifs).toHaveLength(3);
    expect(sentMails).toHaveLength(2);
  });
});
