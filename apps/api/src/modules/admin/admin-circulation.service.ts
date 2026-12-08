import type {
  AdminContactMessageItem,
  AdminDonationItem,
  AdminListQuery,
  AdminLoanItem,
  AdminReservationItem,
  AdminStats,
  AdminVolunteerItem,
  ContactMessageStatus,
  DonationStatus,
  LoanStatus,
  Paginated,
  ReservationStatus,
  VolunteerStatus,
} from "@phoenix/shared";
import { and, desc, eq, gte, ilike, inArray, lt, or, sql } from "drizzle-orm";

import { db } from "../../db";
import {
  articles,
  bookCopies,
  books,
  contactMessages,
  donationRequests,
  events,
  loans,
  notifications,
  partners,
  profiles,
  rescuedBooks,
  reservations,
  users,
  volunteerRequests,
} from "../../db/schema";
import { recordAudit } from "../../lib/audit";
import { toCsv } from "../../lib/csv";
import { badRequest, notFound, unprocessable } from "../../lib/errors";
import { reservationApprovedMail } from "../../lib/mail-templates";
import { sendMail } from "../../lib/mailer";
import { pageOffset, toPage } from "../../lib/pagination";
import { getAllSettings } from "../../lib/settings";
import type { ActorCtx } from "./admin-catalog.service";

const DAY_MS = 86_400_000;

export async function getAdminStats(): Promise<AdminStats> {
  const count = sql<number>`count(*)::int`;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const now = new Date();

  const [
    [pendingRes],
    [activeLoans],
    [overdueLoans],
    [loansMonth],
    [pendingDon],
    [pendingVol],
    [unreadMsg],
    [partnerInq],
  ] = await Promise.all([
    db.select({ n: count }).from(reservations).where(eq(reservations.status, "pending")),
    db.select({ n: count }).from(loans).where(inArray(loans.status, ["active", "overdue"])),
    db
      .select({ n: count })
      .from(loans)
      .where(or(eq(loans.status, "overdue"), and(eq(loans.status, "active"), lt(loans.dueDate, now)))),
    db.select({ n: count }).from(loans).where(gte(loans.checkedOutAt, monthStart)),
    db.select({ n: count }).from(donationRequests).where(eq(donationRequests.status, "pending")),
    db.select({ n: count }).from(volunteerRequests).where(eq(volunteerRequests.status, "pending")),
    db.select({ n: count }).from(contactMessages).where(eq(contactMessages.status, "unread")),
    db.select({ n: count }).from(partners).where(eq(partners.status, "inquiry")),
  ]);

  return {
    pendingReservations: pendingRes!.n,
    activeLoans: activeLoans!.n,
    overdueLoans: overdueLoans!.n,
    loansThisMonth: loansMonth!.n,
    pendingDonations: pendingDon!.n,
    pendingVolunteers: pendingVol!.n,
    unreadMessages: unreadMsg!.n,
    partnerInquiries: partnerInq!.n,
  };
}

// ---------------------------------------------------------------------------
// Reservations
// ---------------------------------------------------------------------------

export async function listAdminReservations(
  query: AdminListQuery & { status?: ReservationStatus },
): Promise<Paginated<AdminReservationItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const conditions = [];
  if (query.status) conditions.push(eq(reservations.status, query.status));
  if (query.q?.trim()) {
    const q = `%${query.q.trim()}%`;
    conditions.push(
      or(ilike(books.titleAr, q), ilike(books.titleEn, q), ilike(users.email, q), ilike(profiles.fullName, q)),
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: reservations.id,
        bookId: reservations.bookId,
        copyId: reservations.copyId,
        userId: reservations.userId,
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
        readerEmail: users.email,
        readerFullName: profiles.fullName,
      })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .innerJoin(bookCopies, eq(bookCopies.id, reservations.copyId))
      .innerJoin(users, eq(users.id, reservations.userId))
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where)
      .orderBy(desc(reservations.requestedAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .innerJoin(users, eq(users.id, reservations.userId))
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  return toPage(
    rows.map((r) => ({
      id: r.id,
      bookId: r.bookId,
      copyId: r.copyId,
      userId: r.userId,
      status: r.status,
      notes: r.notes,
      requestedAt: r.requestedAt.toISOString(),
      expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
      book: { slug: r.bookSlug, titleAr: r.bookTitleAr, titleEn: r.bookTitleEn },
      copy: { inventoryCode: r.inventoryCode, shelfCode: r.shelfCode },
      reader: { email: r.readerEmail, fullName: r.readerFullName ?? "" },
    })),
    total,
    { page, limit },
  );
}

export async function approveReservation(reservationId: string, actor: ActorCtx) {
  const outcome = await db.transaction(async (tx) => {
    const [res] = await tx.select().from(reservations).where(eq(reservations.id, reservationId)).for("update");
    if (!res) throw notFound("Reservation not found");
    if (res.status !== "pending") {
      throw unprocessable("Only pending reservations can be approved", "INVALID_STATE");
    }

    const settings = await getAllSettings(tx);
    const pickupDays = settings.reservation_pickup_days.days;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + pickupDays * DAY_MS);

    await tx
      .update(reservations)
      .set({ status: "approved", approvedBy: actor.id, approvedAt: now, expiresAt })
      .where(eq(reservations.id, reservationId));

    const [[book], [copy], [reader], [profile]] = await Promise.all([
      tx.select({ titleAr: books.titleAr, titleEn: books.titleEn }).from(books).where(eq(books.id, res.bookId)),
      tx.select({ inventoryCode: bookCopies.inventoryCode }).from(bookCopies).where(eq(bookCopies.id, res.copyId)),
      tx.select({ email: users.email }).from(users).where(eq(users.id, res.userId)),
      tx.select({ preferredLanguage: profiles.preferredLanguage }).from(profiles).where(eq(profiles.id, res.userId)),
    ]);

    await tx.insert(notifications).values({
      userId: res.userId,
      titleAr: "تم قبول طلب الحجز",
      titleEn: "Reservation Approved",
      bodyAr: `تم قبول حجز كتاب «${book!.titleAr}». يرجى الاستلام من المكتبة خلال ${pickupDays} أيام.`,
      bodyEn: `Your reservation for "${book!.titleEn}" has been approved. Please pick it up within ${pickupDays} days.`,
    });

    await recordAudit(tx, {
      actorId: actor.id,
      action: "approve_reservation",
      entityType: "reservation",
      entityId: reservationId,
      details: { before: { status: res.status }, after: { status: "approved", expiresAt: expiresAt.toISOString() } },
      ip: actor.ip,
    });

    const locale = profile?.preferredLanguage === "en" ? ("en" as const) : ("ar" as const);
    return {
      email: reader!.email,
      locale,
      title: locale === "ar" ? book!.titleAr : book!.titleEn,
      inventoryCode: copy!.inventoryCode,
      pickupDays,
    };
  });

  sendMail(
    reservationApprovedMail(
      outcome.email,
      outcome.locale,
      outcome.title,
      outcome.inventoryCode,
      outcome.pickupDays,
    ),
  );
}

export async function checkoutReservation(reservationId: string, actor: ActorCtx, notes = "") {
  return db.transaction(async (tx) => {
    const [res] = await tx.select().from(reservations).where(eq(reservations.id, reservationId)).for("update");
    if (!res) throw notFound("Reservation not found");
    if (res.status !== "pending" && res.status !== "approved") {
      throw unprocessable("Reservation is not ready for checkout", "INVALID_STATE");
    }

    const settings = await getAllSettings(tx);
    const days = settings.borrowing_duration_days.days;
    const now = new Date();
    const dueDate = new Date(now.getTime() + days * DAY_MS);

    const [loan] = await tx
      .insert(loans)
      .values({
        reservationId: res.id,
        bookId: res.bookId,
        copyId: res.copyId,
        userId: res.userId,
        checkedOutBy: actor.id,
        checkedOutAt: now,
        dueDate,
        status: "active",
        notes,
      })
      .returning();

    await tx
      .update(reservations)
      .set({
        status: "checked_out",
        approvedBy: res.approvedBy ?? actor.id,
        approvedAt: res.approvedAt ?? now,
      })
      .where(eq(reservations.id, reservationId));

    await tx.update(bookCopies).set({ status: "loaned" }).where(eq(bookCopies.id, res.copyId));

    const [book] = await tx
      .select({ titleAr: books.titleAr, titleEn: books.titleEn })
      .from(books)
      .where(eq(books.id, res.bookId));

    await tx.insert(notifications).values({
      userId: res.userId,
      titleAr: "تم تسجيل استلام الكتاب",
      titleEn: "Book Checked Out",
      bodyAr: `تم تسليمك كتاب «${book!.titleAr}» لمدة ${days} يوماً.`,
      bodyEn: `You checked out "${book!.titleEn}" for ${days} days.`,
    });

    await recordAudit(tx, {
      actorId: actor.id,
      action: "checkout_loan",
      entityType: "loan",
      entityId: loan!.id,
      details: { reservationId, copyId: res.copyId, dueDate: dueDate.toISOString() },
      ip: actor.ip,
    });

    return { id: loan!.id, dueDate: dueDate.toISOString(), status: loan!.status };
  });
}

// ---------------------------------------------------------------------------
// Loans
// ---------------------------------------------------------------------------

export async function listAdminLoans(
  query: AdminListQuery & { status?: LoanStatus; overdueOnly?: boolean },
): Promise<Paginated<AdminLoanItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const conditions = [];
  if (query.status) conditions.push(eq(loans.status, query.status));
  if (query.overdueOnly) {
    conditions.push(or(eq(loans.status, "overdue"), and(eq(loans.status, "active"), lt(loans.dueDate, new Date()))));
  }
  if (query.q?.trim()) {
    const q = `%${query.q.trim()}%`;
    conditions.push(
      or(ilike(books.titleAr, q), ilike(books.titleEn, q), ilike(users.email, q), ilike(profiles.fullName, q)),
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: loans.id,
        reservationId: loans.reservationId,
        bookId: loans.bookId,
        copyId: loans.copyId,
        userId: loans.userId,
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
        readerEmail: users.email,
        readerFullName: profiles.fullName,
      })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .innerJoin(bookCopies, eq(bookCopies.id, loans.copyId))
      .innerJoin(users, eq(users.id, loans.userId))
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where)
      .orderBy(desc(loans.checkedOutAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .innerJoin(users, eq(users.id, loans.userId))
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  return toPage(
    rows.map((r) => ({
      id: r.id,
      reservationId: r.reservationId,
      bookId: r.bookId,
      copyId: r.copyId,
      userId: r.userId,
      checkedOutAt: r.checkedOutAt.toISOString(),
      dueDate: r.dueDate.toISOString(),
      returnedAt: r.returnedAt ? r.returnedAt.toISOString() : null,
      renewalCount: r.renewalCount,
      status: r.status,
      notes: r.notes,
      book: { slug: r.bookSlug, titleAr: r.bookTitleAr, titleEn: r.bookTitleEn },
      copy: { inventoryCode: r.inventoryCode },
      reader: { email: r.readerEmail, fullName: r.readerFullName ?? "" },
    })),
    total,
    { page, limit },
  );
}

export async function returnLoan(loanId: string, actor: ActorCtx) {
  await db.transaction(async (tx) => {
    const [loan] = await tx.select().from(loans).where(eq(loans.id, loanId)).for("update");
    if (!loan) throw notFound("Loan not found");
    if (loan.status !== "active" && loan.status !== "overdue") {
      throw unprocessable("Only active or overdue loans can be returned", "INVALID_STATE");
    }

    const now = new Date();
    await tx.update(loans).set({ status: "returned", returnedAt: now }).where(eq(loans.id, loanId));

    if (loan.reservationId) {
      await tx.update(reservations).set({ status: "returned" }).where(eq(reservations.id, loan.reservationId));
    }

    await tx.update(bookCopies).set({ status: "available" }).where(eq(bookCopies.id, loan.copyId));

    const [book] = await tx
      .select({ titleAr: books.titleAr, titleEn: books.titleEn })
      .from(books)
      .where(eq(books.id, loan.bookId));

    await tx.insert(notifications).values({
      userId: loan.userId,
      titleAr: "تم تأكيد إرجاع الكتاب",
      titleEn: "Book Return Confirmed",
      bodyAr: `شكراً لك! تم تسجيل إرجاع كتاب «${book!.titleAr}».`,
      bodyEn: `Thank you! Return of "${book!.titleEn}" has been recorded.`,
    });

    await recordAudit(tx, {
      actorId: actor.id,
      action: "return_loan",
      entityType: "loan",
      entityId: loanId,
      details: { before: { status: loan.status }, after: { status: "returned" }, copyId: loan.copyId },
      ip: actor.ip,
    });
  });
}

// ---------------------------------------------------------------------------
// Visitor Requests (Donations, Volunteers, Contact Messages)
// ---------------------------------------------------------------------------

export async function listAdminDonations(query: AdminListQuery): Promise<Paginated<AdminDonationItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const conditions = [];
  if (query.status) conditions.push(eq(donationRequests.status, query.status as DonationStatus));
  if (query.q?.trim()) {
    const q = `%${query.q.trim()}%`;
    conditions.push(or(ilike(donationRequests.donorName, q), ilike(donationRequests.email, q)));
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(donationRequests)
      .where(where)
      .orderBy(desc(donationRequests.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(donationRequests).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    { page, limit },
  );
}

export async function updateDonation(id: string, input: { status: DonationStatus; staffNotes: string }, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(donationRequests).where(eq(donationRequests.id, id));
    if (!before) throw notFound("Donation request not found");
    const [after] = await tx.update(donationRequests).set(input).where(eq(donationRequests.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_donation",
      entityType: "donation_request",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return { ...after!, createdAt: after!.createdAt.toISOString() };
  });
}

export async function listAdminVolunteers(query: AdminListQuery): Promise<Paginated<AdminVolunteerItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const conditions = [];
  if (query.status) conditions.push(eq(volunteerRequests.status, query.status as VolunteerStatus));
  if (query.q?.trim()) {
    const q = `%${query.q.trim()}%`;
    conditions.push(or(ilike(volunteerRequests.fullName, q), ilike(volunteerRequests.email, q)));
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(volunteerRequests)
      .where(where)
      .orderBy(desc(volunteerRequests.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(volunteerRequests).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    { page, limit },
  );
}

export async function updateVolunteer(
  id: string,
  input: { status: VolunteerStatus; staffNotes: string },
  actor: ActorCtx,
) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(volunteerRequests).where(eq(volunteerRequests.id, id));
    if (!before) throw notFound("Volunteer request not found");
    const [after] = await tx.update(volunteerRequests).set(input).where(eq(volunteerRequests.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_volunteer",
      entityType: "volunteer_request",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return { ...after!, createdAt: after!.createdAt.toISOString() };
  });
}

export async function listAdminMessages(query: AdminListQuery): Promise<Paginated<AdminContactMessageItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const conditions = [];
  if (query.status) conditions.push(eq(contactMessages.status, query.status as ContactMessageStatus));
  if (query.q?.trim()) {
    const q = `%${query.q.trim()}%`;
    conditions.push(
      or(ilike(contactMessages.fullName, q), ilike(contactMessages.email, q), ilike(contactMessages.subject, q)),
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(contactMessages)
      .where(where)
      .orderBy(desc(contactMessages.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(contactMessages).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    { page, limit },
  );
}

export async function updateContactMessage(
  id: string,
  input: { status: ContactMessageStatus; staffNotes: string },
  actor: ActorCtx,
) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(contactMessages).where(eq(contactMessages.id, id));
    if (!before) throw notFound("Contact message not found");
    const [after] = await tx.update(contactMessages).set(input).where(eq(contactMessages.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_contact_message",
      entityType: "contact_message",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return { ...after!, createdAt: after!.createdAt.toISOString() };
  });
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

export async function exportAdminCsv(resource: string): Promise<{ filename: string; csv: string }> {
  switch (resource) {
    case "books": {
      const rows = await db.select().from(books).orderBy(desc(books.createdAt));
      return {
        filename: "phoenix-books.csv",
        csv: toCsv(
          ["id", "slug", "titleAr", "titleEn", "authorNameAr", "authorNameEn", "language", "isbn", "isRare", "isRescued", "archived"],
          rows.map((r) => [r.id, r.slug, r.titleAr, r.titleEn, r.authorNameAr, r.authorNameEn, r.language, r.isbn, r.isRare, r.isRescued, r.archived]),
        ),
      };
    }
    case "reservations": {
      const rows = await db
        .select({
          id: reservations.id,
          status: reservations.status,
          requestedAt: reservations.requestedAt,
          bookTitleAr: books.titleAr,
          inventoryCode: bookCopies.inventoryCode,
          email: users.email,
        })
        .from(reservations)
        .innerJoin(books, eq(books.id, reservations.bookId))
        .innerJoin(bookCopies, eq(bookCopies.id, reservations.copyId))
        .innerJoin(users, eq(users.id, reservations.userId))
        .orderBy(desc(reservations.requestedAt));
      return {
        filename: "phoenix-reservations.csv",
        csv: toCsv(
          ["id", "status", "bookTitleAr", "inventoryCode", "readerEmail", "requestedAt"],
          rows.map((r) => [r.id, r.status, r.bookTitleAr, r.inventoryCode, r.email, r.requestedAt]),
        ),
      };
    }
    case "loans": {
      const rows = await db
        .select({
          id: loans.id,
          status: loans.status,
          checkedOutAt: loans.checkedOutAt,
          dueDate: loans.dueDate,
          returnedAt: loans.returnedAt,
          renewalCount: loans.renewalCount,
          bookTitleAr: books.titleAr,
          inventoryCode: bookCopies.inventoryCode,
          email: users.email,
        })
        .from(loans)
        .innerJoin(books, eq(books.id, loans.bookId))
        .innerJoin(bookCopies, eq(bookCopies.id, loans.copyId))
        .innerJoin(users, eq(users.id, loans.userId))
        .orderBy(desc(loans.checkedOutAt));
      return {
        filename: "phoenix-loans.csv",
        csv: toCsv(
          ["id", "status", "bookTitleAr", "inventoryCode", "readerEmail", "checkedOutAt", "dueDate", "returnedAt", "renewalCount"],
          rows.map((r) => [r.id, r.status, r.bookTitleAr, r.inventoryCode, r.email, r.checkedOutAt, r.dueDate, r.returnedAt, r.renewalCount]),
        ),
      };
    }
    case "donations": {
      const rows = await db.select().from(donationRequests).orderBy(desc(donationRequests.createdAt));
      return {
        filename: "phoenix-donations.csv",
        csv: toCsv(
          ["id", "donorName", "email", "phone", "donationType", "quantity", "bookTitles", "status", "staffNotes", "createdAt"],
          rows.map((r) => [r.id, r.donorName, r.email, r.phone, r.donationType, r.quantity, r.bookTitles, r.status, r.staffNotes, r.createdAt]),
        ),
      };
    }
    case "volunteers": {
      const rows = await db.select().from(volunteerRequests).orderBy(desc(volunteerRequests.createdAt));
      return {
        filename: "phoenix-volunteers.csv",
        csv: toCsv(
          ["id", "fullName", "email", "phone", "skills", "availability", "status", "staffNotes", "createdAt"],
          rows.map((r) => [r.id, r.fullName, r.email, r.phone, r.skills, r.availability, r.status, r.staffNotes, r.createdAt]),
        ),
      };
    }
    case "messages": {
      const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
      return {
        filename: "phoenix-contact-messages.csv",
        csv: toCsv(
          ["id", "fullName", "email", "subject", "message", "status", "staffNotes", "createdAt"],
          rows.map((r) => [r.id, r.fullName, r.email, r.subject, r.message, r.status, r.staffNotes, r.createdAt]),
        ),
      };
    }
    case "partners": {
      const rows = await db.select().from(partners).orderBy(desc(partners.createdAt));
      return {
        filename: "phoenix-partners.csv",
        csv: toCsv(
          ["id", "organizationName", "contactName", "email", "partnershipType", "status", "isPublic", "createdAt"],
          rows.map((r) => [r.id, r.organizationName, r.contactName, r.email, r.partnershipType, r.status, r.isPublic, r.createdAt]),
        ),
      };
    }
    case "events": {
      const rows = await db.select().from(events).orderBy(desc(events.eventDate));
      return {
        filename: "phoenix-events.csv",
        csv: toCsv(
          ["id", "slug", "titleAr", "titleEn", "category", "eventDate", "capacity", "registeredCount", "status"],
          rows.map((r) => [r.id, r.slug, r.titleAr, r.titleEn, r.category, r.eventDate, r.capacity, r.registeredCount, r.status]),
        ),
      };
    }
    case "rescued-books": {
      const rows = await db.select().from(rescuedBooks).orderBy(desc(rescuedBooks.createdAt));
      return {
        filename: "phoenix-rescued-books.csv",
        csv: toCsv(
          ["id", "slug", "titleAr", "titleEn", "authorAr", "authorEn", "originLocationAr", "rescuedDate", "approvedForPublication"],
          rows.map((r) => [r.id, r.slug, r.titleAr, r.titleEn, r.authorAr, r.authorEn, r.originLocationAr, r.rescuedDate, r.approvedForPublication]),
        ),
      };
    }
    case "articles": {
      const rows = await db.select().from(articles).orderBy(desc(articles.publishedAt));
      return {
        filename: "phoenix-articles.csv",
        csv: toCsv(
          ["id", "slug", "kind", "titleAr", "titleEn", "authorNameAr", "published", "publishedAt"],
          rows.map((r) => [r.id, r.slug, r.kind, r.titleAr, r.titleEn, r.authorNameAr, r.published, r.publishedAt]),
        ),
      };
    }
    default:
      throw badRequest(`Unknown export resource: ${resource}`);
  }
}
