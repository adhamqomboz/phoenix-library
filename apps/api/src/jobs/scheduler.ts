import { and, eq, gt, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import cron, { type ScheduledTask } from "node-cron";

import { db } from "../db";
import { bookCopies, books, emailTokens, events, loans, notifications, profiles, reservations, sessions, users } from "../db/schema";
import { logger } from "../lib/logger";
import { loanDueReminderMail, loanOverdueMail } from "../lib/mail-templates";
import { sendMail } from "../lib/mailer";
import { getAllSettings } from "../lib/settings";

const DAY_MS = 86_400_000;

export async function markOverdueLoans(now = new Date()): Promise<number> {
  const rows = await db
    .select({
      id: loans.id,
      reservationId: loans.reservationId,
      userId: loans.userId,
      dueDate: loans.dueDate,
      overdueNotifiedAt: loans.overdueNotifiedAt,
      bookTitleAr: books.titleAr,
      bookTitleEn: books.titleEn,
      email: users.email,
      preferredLanguage: profiles.preferredLanguage,
    })
    .from(loans)
    .innerJoin(books, eq(books.id, loans.bookId))
    .innerJoin(users, eq(users.id, loans.userId))
    .leftJoin(profiles, eq(profiles.id, users.id))
    .where(and(eq(loans.status, "active"), lt(loans.dueDate, now)));

  for (const loan of rows) {
    await db.transaction(async (tx) => {
      await tx
        .update(loans)
        .set({ status: "overdue", overdueNotifiedAt: loan.overdueNotifiedAt ?? now })
        .where(and(eq(loans.id, loan.id), eq(loans.status, "active")));

      if (loan.reservationId) {
        await tx
          .update(reservations)
          .set({ status: "overdue" })
          .where(and(eq(reservations.id, loan.reservationId), eq(reservations.status, "checked_out")));
      }

      if (!loan.overdueNotifiedAt) {
        await tx.insert(notifications).values({
          userId: loan.userId,
          titleAr: "تنبيه تأخر إرجاع كتاب",
          titleEn: "Overdue Book Notice",
          bodyAr: `تجاوزت إعارة كتاب «${loan.bookTitleAr}» موعد الإرجاع. يرجى إعادته للمكتبة.`,
          bodyEn: `Your loan for "${loan.bookTitleEn}" is overdue. Please return it to the library.`,
        });
      }
    });

    if (!loan.overdueNotifiedAt) {
      const locale = loan.preferredLanguage === "en" ? "en" : "ar";
      const title = locale === "ar" ? loan.bookTitleAr : loan.bookTitleEn;
      sendMail(loanOverdueMail(loan.email, locale, title, loan.dueDate));
    }
  }
  return rows.length;
}

export async function cancelExpiredReservations(now = new Date()): Promise<number> {
  const settings = await getAllSettings(db);
  const pickupDays = settings.reservation_pickup_days.days;
  const cutoff = new Date(now.getTime() - pickupDays * DAY_MS);

  const candidates = await db
    .select({
      id: reservations.id,
      copyId: reservations.copyId,
      userId: reservations.userId,
      bookTitleAr: books.titleAr,
      bookTitleEn: books.titleEn,
    })
    .from(reservations)
    .innerJoin(books, eq(books.id, reservations.bookId))
    .where(
      and(
        eq(reservations.status, "approved"),
        or(
          and(isNotNull(reservations.expiresAt), lt(reservations.expiresAt, now)),
          and(isNotNull(reservations.approvedAt), lt(reservations.approvedAt, cutoff)),
        ),
      ),
    );

  let cancelled = 0;
  for (const res of candidates) {
    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({ id: reservations.id, status: reservations.status })
        .from(reservations)
        .where(eq(reservations.id, res.id))
        .for("update");
      if (!locked || locked.status !== "approved") return;

      await tx.update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, res.id));
      await tx
        .update(bookCopies)
        .set({ status: "available" })
        .where(and(eq(bookCopies.id, res.copyId), eq(bookCopies.status, "reserved")));

      await tx.insert(notifications).values({
        userId: res.userId,
        titleAr: "انتهت مهلة استلام الحجز",
        titleEn: "Reservation Pickup Expired",
        bodyAr: `تم إلغاء حجز كتاب «${res.bookTitleAr}» لعدم الاستلام خلال المهلة المحددة.`,
        bodyEn: `Your approved reservation for "${res.bookTitleEn}" expired because it was not picked up in time.`,
      });
      cancelled++;
    });
  }
  return cancelled;
}

export async function sendDueReminders(now = new Date()): Promise<number> {
  const windowEnd = new Date(now.getTime() + 2 * DAY_MS);
  const rows = await db
    .select({
      id: loans.id,
      userId: loans.userId,
      dueDate: loans.dueDate,
      bookTitleAr: books.titleAr,
      bookTitleEn: books.titleEn,
      email: users.email,
      preferredLanguage: profiles.preferredLanguage,
    })
    .from(loans)
    .innerJoin(books, eq(books.id, loans.bookId))
    .innerJoin(users, eq(users.id, loans.userId))
    .leftJoin(profiles, eq(profiles.id, users.id))
    .where(
      and(
        eq(loans.status, "active"),
        isNull(loans.reminderSentAt),
        gt(loans.dueDate, now),
        lte(loans.dueDate, windowEnd),
      ),
    );

  for (const loan of rows) {
    await db.transaction(async (tx) => {
      await tx.update(loans).set({ reminderSentAt: now }).where(eq(loans.id, loan.id));
      await tx.insert(notifications).values({
        userId: loan.userId,
        titleAr: "تذكير بموعد إرجاع كتاب",
        titleEn: "Book Return Reminder",
        bodyAr: `اقترب موعد إرجاع كتاب «${loan.bookTitleAr}».`,
        bodyEn: `Your loan for "${loan.bookTitleEn}" is due soon.`,
      });
    });

    const locale = loan.preferredLanguage === "en" ? "en" : "ar";
    const title = locale === "ar" ? loan.bookTitleAr : loan.bookTitleEn;
    sendMail(loanDueReminderMail(loan.email, locale, title, loan.dueDate));
  }
  return rows.length;
}

export async function completePastEvents(now = new Date()): Promise<number> {
  const updated = await db
    .update(events)
    .set({ status: "completed" })
    .where(and(eq(events.status, "upcoming"), sql`coalesce(${events.endDate}, ${events.eventDate}) < ${now}`))
    .returning({ id: events.id });
  return updated.length;
}

export async function cleanupExpiredAuth(now = new Date()): Promise<{ sessions: number; tokens: number }> {
  const sessionCutoff = new Date(now.getTime() - 7 * DAY_MS);
  const tokenCutoff = new Date(now.getTime() - DAY_MS);

  const [delSessions, delTokens] = await Promise.all([
    db
      .delete(sessions)
      .where(or(lt(sessions.expiresAt, sessionCutoff), lt(sessions.revokedAt, sessionCutoff)))
      .returning({ id: sessions.id }),
    db
      .delete(emailTokens)
      .where(or(lt(emailTokens.expiresAt, tokenCutoff), isNotNull(emailTokens.usedAt)))
      .returning({ id: emailTokens.id }),
  ]);

  return { sessions: delSessions.length, tokens: delTokens.length };
}

export async function runDailyJobs(now = new Date()) {
  const overdue = await markOverdueLoans(now);
  const cancelled = await cancelExpiredReservations(now);
  const reminders = await sendDueReminders(now);
  const completedEvents = await completePastEvents(now);
  const cleaned = await cleanupExpiredAuth(now);
  return { overdue, cancelled, reminders, completedEvents, cleaned };
}

export function startScheduler(): ScheduledTask {
  // Run daily at 06:00 Gaza time (and catch up gently if needed).
  const task = cron.schedule(
    "0 6 * * *",
    () => {
      runDailyJobs()
        .then((summary) => logger.info({ summary }, "Daily maintenance jobs completed"))
        .catch((err) => logger.error({ err }, "Daily maintenance jobs failed"));
    },
    { timezone: "Asia/Gaza" },
  );
  return task;
}
