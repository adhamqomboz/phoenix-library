import type {
  AppRole,
  CreateReservationInput,
  EventRegistrationItem,
  FavoriteItem,
  LoanItem,
  NotificationItem,
  RegisterEventInput,
  ReservationItem,
  UpdateProfileInput,
} from "@phoenix/shared";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";

import { db } from "../../db";
import {
  bookCopies,
  books,
  eventRegistrations,
  events,
  favorites,
  loans,
  notifications,
  profiles,
  reservations,
  users,
} from "../../db/schema";
import { recordAudit } from "../../lib/audit";
import { conflict, forbidden, notFound, unprocessable } from "../../lib/errors";
import { eventRegistrationMail } from "../../lib/mail-templates";
import { sendMail } from "../../lib/mailer";
import { getAllSettings } from "../../lib/settings";
import { getMe } from "../auth/auth.service";

const DAY_MS = 86_400_000;

export async function getReaderProfile(userId: string) {
  return getMe(userId);
}

export async function updateReaderProfile(userId: string, input: UpdateProfileInput) {
  await db
    .update(profiles)
    .set({
      fullName: input.fullName,
      phone: input.phone ?? "",
      bio: input.bio ?? "",
      preferredLanguage: input.preferredLanguage,
    })
    .where(eq(profiles.id, userId));
  return getMe(userId);
}

export async function listMyReservations(userId: string): Promise<ReservationItem[]> {
  const rows = await db
    .select({
      id: reservations.id,
      bookId: reservations.bookId,
      copyId: reservations.copyId,
      status: reservations.status,
      notes: reservations.notes,
      requestedAt: reservations.requestedAt,
      expiresAt: reservations.expiresAt,
      approvedAt: reservations.approvedAt,
      bookSlug: books.slug,
      bookTitleAr: books.titleAr,
      bookTitleEn: books.titleEn,
      inventoryCode: bookCopies.inventoryCode,
      shelfCode: bookCopies.shelfCode,
    })
    .from(reservations)
    .innerJoin(books, eq(books.id, reservations.bookId))
    .innerJoin(bookCopies, eq(bookCopies.id, reservations.copyId))
    .where(eq(reservations.userId, userId))
    .orderBy(desc(reservations.requestedAt));

  return rows.map((r) => ({
    id: r.id,
    bookId: r.bookId,
    copyId: r.copyId,
    status: r.status,
    notes: r.notes,
    requestedAt: r.requestedAt.toISOString(),
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
    book: { slug: r.bookSlug, titleAr: r.bookTitleAr, titleEn: r.bookTitleEn },
    copy: { inventoryCode: r.inventoryCode, shelfCode: r.shelfCode },
  }));
}

export async function reserveCopy(userId: string, input: CreateReservationInput) {
  return db.transaction(async (tx) => {
    const [copy] = await tx
      .select()
      .from(bookCopies)
      .where(eq(bookCopies.id, input.copyId))
      .for("update");
    if (!copy) throw notFound("Book copy not found");

    const [book] = await tx.select().from(books).where(eq(books.id, copy.bookId));
    if (!book || book.archived) throw notFound("Book not found");
    if (book.isRare || copy.status === "reference_only") {
      throw unprocessable("Rare books are restricted to in-library reference only", "RARE_BOOK");
    }
    if (copy.status !== "available") {
      throw conflict("This physical copy is currently not available for reservation", "COPY_UNAVAILABLE");
    }

    const settings = await getAllSettings(tx);
    const maxLoans = settings.max_active_loans.count;
    const pickupDays = settings.reservation_pickup_days.days;

    const [loanCountRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(loans)
      .where(and(eq(loans.userId, userId), inArray(loans.status, ["active", "overdue"])));
    const count = loanCountRow?.count ?? 0;

    if (count >= maxLoans) {
      throw unprocessable(`You have reached the maximum of ${maxLoans} active loans`, "MAX_ACTIVE_LOANS");
    }

    const expiresAt = new Date(Date.now() + pickupDays * DAY_MS);
    const [created] = await tx
      .insert(reservations)
      .values({
        bookId: book.id,
        copyId: copy.id,
        userId,
        status: "pending",
        notes: input.notes ?? "",
        expiresAt,
      })
      .returning();

    await tx.update(bookCopies).set({ status: "reserved" }).where(eq(bookCopies.id, copy.id));

    await tx.insert(notifications).values({
      userId,
      titleAr: "تم استلام طلب الحجز",
      titleEn: "Reservation Request Received",
      bodyAr: `طلبك لحجز كتاب «${book.titleAr}» (${copy.inventoryCode}) قيد المراجعة.`,
      bodyEn: `Your reservation for "${book.titleEn}" (${copy.inventoryCode}) is pending staff review.`,
    });

    return {
      id: created!.id,
      bookId: created!.bookId,
      copyId: created!.copyId,
      status: created!.status,
      requestedAt: created!.requestedAt.toISOString(),
      expiresAt: created!.expiresAt ? created!.expiresAt.toISOString() : null,
    };
  });
}

export async function cancelReservation(
  reservationId: string,
  actor: { id: string; roles: AppRole[] },
  ip = "",
) {
  const isStaff = actor.roles.includes("admin") || actor.roles.includes("librarian");

  await db.transaction(async (tx) => {
    const [res] = await tx
      .select()
      .from(reservations)
      .where(eq(reservations.id, reservationId))
      .for("update");
    if (!res) throw notFound("Reservation not found");

    if (res.userId !== actor.id && !isStaff) {
      throw forbidden("You cannot cancel another reader's reservation");
    }
    if (res.status !== "pending" && res.status !== "approved") {
      throw unprocessable("Only pending or approved reservations can be cancelled", "INVALID_STATE");
    }

    await tx.update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, reservationId));
    await tx
      .update(bookCopies)
      .set({ status: "available" })
      .where(and(eq(bookCopies.id, res.copyId), eq(bookCopies.status, "reserved")));

    if (isStaff && res.userId !== actor.id) {
      await recordAudit(tx, {
        actorId: actor.id,
        action: "cancel_reservation",
        entityType: "reservation",
        entityId: reservationId,
        details: { before: { status: res.status }, after: { status: "cancelled" }, copyId: res.copyId },
        ip,
      });
    }
  });
}

export async function listMyLoans(userId: string): Promise<LoanItem[]> {
  const rows = await db
    .select({
      id: loans.id,
      reservationId: loans.reservationId,
      bookId: loans.bookId,
      copyId: loans.copyId,
      checkedOutAt: loans.checkedOutAt,
      dueDate: loans.dueDate,
      returnedAt: loans.returnedAt,
      renewalCount: loans.renewalCount,
      status: loans.status,
      notes: loans.notes,
      bookSlug: books.slug,
      bookTitleAr: books.titleAr,
      bookTitleEn: books.titleEn,
      inventoryCode: bookCopies.inventoryCode,
    })
    .from(loans)
    .innerJoin(books, eq(books.id, loans.bookId))
    .innerJoin(bookCopies, eq(bookCopies.id, loans.copyId))
    .where(eq(loans.userId, userId))
    .orderBy(desc(loans.checkedOutAt));

  return rows.map((r) => ({
    id: r.id,
    reservationId: r.reservationId,
    bookId: r.bookId,
    copyId: r.copyId,
    checkedOutAt: r.checkedOutAt.toISOString(),
    dueDate: r.dueDate.toISOString(),
    returnedAt: r.returnedAt ? r.returnedAt.toISOString() : null,
    renewalCount: r.renewalCount,
    status: r.status,
    notes: r.notes,
    book: { slug: r.bookSlug, titleAr: r.bookTitleAr, titleEn: r.bookTitleEn },
    copy: { inventoryCode: r.inventoryCode },
  }));
}

export async function renewLoan(loanId: string, actor: { id: string; roles: AppRole[] }, ip = "") {
  const isStaff = actor.roles.includes("admin") || actor.roles.includes("librarian");

  return db.transaction(async (tx) => {
    const [loan] = await tx.select().from(loans).where(eq(loans.id, loanId)).for("update");
    if (!loan) throw notFound("Loan not found");
    if (loan.userId !== actor.id && !isStaff) {
      throw forbidden("You cannot renew another reader's loan");
    }
    if (loan.status !== "active") {
      throw unprocessable("Only active loans can be renewed", "INVALID_STATE");
    }

    const now = new Date();
    if (loan.dueDate.getTime() <= now.getTime()) {
      throw unprocessable("Overdue loans cannot be renewed", "LOAN_OVERDUE");
    }

    const settings = await getAllSettings(tx);
    const maxRenewals = settings.max_renewals.count;
    const durationDays = settings.borrowing_duration_days.days;

    if (loan.renewalCount >= maxRenewals && !isStaff) {
      throw unprocessable(`Maximum renewal limit (${maxRenewals}) reached`, "MAX_RENEWALS");
    }

    // Check if another reader has a pending/approved reservation for the same book.
    const [waitingReservation] = await tx
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.bookId, loan.bookId),
          inArray(reservations.status, ["pending", "approved"]),
          ne(reservations.userId, loan.userId),
        ),
      )
      .limit(1);

    if (waitingReservation) {
      throw conflict("Cannot renew because another reader is waiting for this book", "BOOK_HAS_RESERVATION");
    }

    const newDueDate = new Date(Math.max(loan.dueDate.getTime(), now.getTime()) + durationDays * DAY_MS);
    const nextCount = loan.renewalCount + 1;

    await tx
      .update(loans)
      .set({ dueDate: newDueDate, renewalCount: nextCount, reminderSentAt: null })
      .where(eq(loans.id, loanId));

    if (isStaff && loan.userId !== actor.id) {
      await recordAudit(tx, {
        actorId: actor.id,
        action: "renew_loan",
        entityType: "loan",
        entityId: loanId,
        details: {
          before: { dueDate: loan.dueDate.toISOString(), renewalCount: loan.renewalCount },
          after: { dueDate: newDueDate.toISOString(), renewalCount: nextCount },
        },
        ip,
      });
    }

    return { id: loanId, dueDate: newDueDate.toISOString(), renewalCount: nextCount };
  });
}

export async function listMyFavorites(userId: string): Promise<FavoriteItem[]> {
  const rows = await db
    .select({
      bookId: favorites.bookId,
      createdAt: favorites.createdAt,
      slug: books.slug,
      titleAr: books.titleAr,
      titleEn: books.titleEn,
      authorNameAr: books.authorNameAr,
      authorNameEn: books.authorNameEn,
      coverUrl: books.coverUrl,
    })
    .from(favorites)
    .innerJoin(books, eq(books.id, favorites.bookId))
    .where(eq(favorites.userId, userId))
    .orderBy(desc(favorites.createdAt));

  return rows.map((r) => ({
    bookId: r.bookId,
    createdAt: r.createdAt.toISOString(),
    book: {
      slug: r.slug,
      titleAr: r.titleAr,
      titleEn: r.titleEn,
      authorNameAr: r.authorNameAr,
      authorNameEn: r.authorNameEn,
      coverUrl: r.coverUrl,
    },
  }));
}

export async function addFavorite(userId: string, bookId: string) {
  const [book] = await db
    .select({ id: books.id })
    .from(books)
    .where(and(eq(books.id, bookId), eq(books.archived, false)));
  if (!book) throw notFound("Book not found");

  await db.insert(favorites).values({ userId, bookId }).onConflictDoNothing();
  return { bookId };
}

export async function removeFavorite(userId: string, bookId: string) {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.bookId, bookId)));
}

export async function listMyNotifications(userId: string): Promise<NotificationItem[]> {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  return rows.map((n) => ({
    id: n.id,
    titleAr: n.titleAr,
    titleEn: n.titleEn,
    bodyAr: n.bodyAr,
    bodyEn: n.bodyEn,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const [row] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .returning({ id: notifications.id });
  if (!row) throw notFound("Notification not found");
}

export async function markAllNotificationsRead(userId: string) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
}

export async function listMyEvents(userId: string): Promise<EventRegistrationItem[]> {
  const rows = await db
    .select({
      id: eventRegistrations.id,
      eventId: eventRegistrations.eventId,
      fullName: eventRegistrations.fullName,
      email: eventRegistrations.email,
      phone: eventRegistrations.phone,
      notes: eventRegistrations.notes,
      attended: eventRegistrations.attended,
      status: eventRegistrations.status,
      createdAt: eventRegistrations.createdAt,
      eventSlug: events.slug,
      eventTitleAr: events.titleAr,
      eventTitleEn: events.titleEn,
      eventDate: events.eventDate,
      locationAr: events.locationAr,
      locationEn: events.locationEn,
      eventStatus: events.status,
    })
    .from(eventRegistrations)
    .innerJoin(events, eq(events.id, eventRegistrations.eventId))
    .where(eq(eventRegistrations.userId, userId))
    .orderBy(desc(eventRegistrations.createdAt));

  return rows.map((r) => ({
    id: r.id,
    eventId: r.eventId,
    fullName: r.fullName,
    email: r.email,
    phone: r.phone,
    notes: r.notes,
    attended: r.attended,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    event: {
      slug: r.eventSlug,
      titleAr: r.eventTitleAr,
      titleEn: r.eventTitleEn,
      eventDate: r.eventDate.toISOString(),
      locationAr: r.locationAr,
      locationEn: r.locationEn,
      status: r.eventStatus,
    },
  }));
}

export async function registerForEvent(eventId: string, input: RegisterEventInput, userId?: string) {
  const outcome = await db.transaction(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId)).for("update");
    if (!event) throw notFound("Event not found");

    const now = new Date();
    if (event.status !== "upcoming" || event.eventDate.getTime() <= now.getTime()) {
      throw unprocessable("Registration is closed for this event", "EVENT_CLOSED");
    }

    const [regCountRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.status, "confirmed")));
    const count = regCountRow?.count ?? 0;

    if (count >= event.capacity) {
      throw conflict("Event capacity is full", "EVENT_FULL");
    }

    let created;
    try {
      const [row] = await tx
        .insert(eventRegistrations)
        .values({
          eventId,
          userId: userId ?? null,
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          phone: input.phone ?? "",
          notes: input.notes ?? "",
          status: "confirmed",
        })
        .returning();
      created = row!;
    } catch (err) {
      const pgCode = (err as { code?: string; cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code;
      if (pgCode === "23505") {
        throw conflict("This email is already registered for the event", "ALREADY_REGISTERED");
      }
      throw err;
    }

    await tx.update(events).set({ registeredCount: count + 1 }).where(eq(events.id, eventId));

    let locale: "ar" | "en" = "ar";
    if (userId) {
      await tx.insert(notifications).values({
        userId,
        titleAr: "تم تأكيد تسجيلك في الفعالية",
        titleEn: "Event Registration Confirmed",
        bodyAr: `تم تسجيلك بنجاح في فعالية «${event.titleAr}».`,
        bodyEn: `You are registered for "${event.titleEn}".`,
      });
      const [profile] = await tx
        .select({ preferredLanguage: profiles.preferredLanguage })
        .from(profiles)
        .where(eq(profiles.id, userId));
      if (profile?.preferredLanguage === "en") locale = "en";
    } else {
      const [userByEmail] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email.toLowerCase()));
      if (userByEmail) {
        const [profile] = await tx
          .select({ preferredLanguage: profiles.preferredLanguage })
          .from(profiles)
          .where(eq(profiles.id, userByEmail.id));
        if (profile?.preferredLanguage === "en") locale = "en";
      }
    }

    return {
      registration: {
        id: created.id,
        eventId: created.eventId,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      },
      emailInfo: {
        to: input.email.toLowerCase(),
        locale,
        title: locale === "ar" ? event.titleAr : event.titleEn,
        eventDate: event.eventDate,
        location: locale === "ar" ? event.locationAr : event.locationEn,
        slug: event.slug,
      },
    };
  });

  // Send confirmation email outside the transaction so mail latency doesn't hold DB locks.
  sendMail(
    eventRegistrationMail(
      outcome.emailInfo.to,
      outcome.emailInfo.locale,
      outcome.emailInfo.title,
      outcome.emailInfo.eventDate,
      outcome.emailInfo.location,
      outcome.emailInfo.slug,
    ),
  );

  return outcome.registration;
}
