import type {
  AdminAuthorItem,
  AdminEventRegistrationItem,
  AdminListQuery,
  AdminPartnerItem,
  ArticleInput,
  AuthorInput,
  BookCopyInput,
  BookInput,
  CategoryInput,
  EventInput,
  Paginated,
  PartnerInput,
  RescuedBookInput,
} from "@phoenix/shared";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { db } from "../../db";
import {
  articles,
  authors,
  bookCopies,
  books,
  categories,
  eventRegistrations,
  events,
  partners,
  rescuedBooks,
} from "../../db/schema";
import { recordAudit } from "../../lib/audit";
import { deleteCloudinaryImage } from "../../lib/cloudinary";
import { notFound, unprocessable } from "../../lib/errors";
import { pageOffset, toPage } from "../../lib/pagination";
import { clearStatsCache } from "../site/site.service";

export interface ActorCtx {
  id: string;
  ip: string;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listAdminCategories() {
  const rows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameAr: categories.nameAr,
      nameEn: categories.nameEn,
      descriptionAr: categories.descriptionAr,
      descriptionEn: categories.descriptionEn,
      sortOrder: categories.sortOrder,
      bookCount: sql<number>`count(${books.id})::int`,
    })
    .from(categories)
    .leftJoin(books, eq(books.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.nameEn));
  return rows;
}

export async function createCategory(input: CategoryInput, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(categories).values(input).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_category",
      entityType: "category",
      entityId: row!.id,
      details: { after: row },
      ip: actor.ip,
    });
    return row!;
  });
}

export async function updateCategory(id: string, input: Partial<CategoryInput>, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(categories).where(eq(categories.id, id));
    if (!before) throw notFound("Category not found");
    const [after] = await tx.update(categories).set(input).where(eq(categories.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_category",
      entityType: "category",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return after!;
  });
}

export async function deleteCategory(id: string, actor: ActorCtx) {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(categories).where(eq(categories.id, id));
    if (!before) throw notFound("Category not found");
    await tx.delete(categories).where(eq(categories.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_category",
      entityType: "category",
      entityId: id,
      details: { before },
      ip: actor.ip,
    });
  });
}

// ---------------------------------------------------------------------------
// Authors
// ---------------------------------------------------------------------------

export async function listAdminAuthors(): Promise<AdminAuthorItem[]> {
  const rows = await db.select().from(authors).orderBy(asc(authors.nameAr));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function createAuthor(input: AuthorInput, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(authors).values(input).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_author",
      entityType: "author",
      entityId: row!.id,
      details: { after: row },
      ip: actor.ip,
    });
    return { ...row!, createdAt: row!.createdAt.toISOString() };
  });
}

export async function updateAuthor(id: string, input: Partial<AuthorInput>, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(authors).where(eq(authors.id, id));
    if (!before) throw notFound("Author not found");
    const [after] = await tx.update(authors).set(input).where(eq(authors.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_author",
      entityType: "author",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return { ...after!, createdAt: after!.createdAt.toISOString() };
  });
}

export async function deleteAuthor(id: string, actor: ActorCtx) {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(authors).where(eq(authors.id, id));
    if (!before) throw notFound("Author not found");
    await tx.delete(authors).where(eq(authors.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_author",
      entityType: "author",
      entityId: id,
      details: { before },
      ip: actor.ip,
    });
  });
}

// ---------------------------------------------------------------------------
// Books & Physical Copies
// ---------------------------------------------------------------------------

export async function listAdminBooks(query: AdminListQuery) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q
    ? or(
        ilike(books.titleAr, `%${q}%`),
        ilike(books.titleEn, `%${q}%`),
        ilike(books.authorNameAr, `%${q}%`),
        ilike(books.authorNameEn, `%${q}%`),
        ilike(books.isbn, `%${q}%`),
        ilike(books.slug, `%${q}%`),
      )
    : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(books)
      .where(where)
      .orderBy(desc(books.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(books).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  const ids = rows.map((r) => r.id);
  const copyRows = ids.length
    ? await db.select().from(bookCopies).where(inArray(bookCopies.bookId, ids)).orderBy(asc(bookCopies.inventoryCode))
    : [];
  const copiesByBook = new Map<string, typeof copyRows>();
  for (const c of copyRows) {
    const arr = copiesByBook.get(c.bookId) ?? [];
    arr.push(c);
    copiesByBook.set(c.bookId, arr);
  }

  return toPage(
    rows.map((b) => ({
      ...b,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
      copies: (copiesByBook.get(b.id) ?? []).map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
    })),
    total,
    { page, limit },
  );
}

export async function createBook(input: BookInput, actor: ActorCtx) {
  const created = await db.transaction(async (tx) => {
    const [row] = await tx.insert(books).values(input).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_book",
      entityType: "book",
      entityId: row!.id,
      details: { after: row },
      ip: actor.ip,
    });
    return row!;
  });
  clearStatsCache();
  return { ...created, createdAt: created.createdAt.toISOString(), updatedAt: created.updatedAt.toISOString() };
}

export async function updateBook(id: string, input: Partial<BookInput>, actor: ActorCtx) {
  const { before, after } = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(books).where(eq(books.id, id));
    if (!prev) throw notFound("Book not found");
    const [next] = await tx.update(books).set(input).where(eq(books.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_book",
      entityType: "book",
      entityId: id,
      details: { before: prev, after: next },
      ip: actor.ip,
    });
    return { before: prev, after: next! };
  });

  if (before.coverPublicId && input.coverPublicId !== undefined && input.coverPublicId !== before.coverPublicId) {
    await deleteCloudinaryImage(before.coverPublicId);
  }
  clearStatsCache();
  return { ...after, createdAt: after.createdAt.toISOString(), updatedAt: after.updatedAt.toISOString() };
}

export async function deleteBook(id: string, actor: ActorCtx) {
  const before = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(books).where(eq(books.id, id));
    if (!prev) throw notFound("Book not found");
    await tx.delete(books).where(eq(books.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_book",
      entityType: "book",
      entityId: id,
      details: { before: prev },
      ip: actor.ip,
    });
    return prev;
  });
  await deleteCloudinaryImage(before.coverPublicId);
  clearStatsCache();
}

export async function createBookCopy(bookId: string, input: Omit<BookCopyInput, "bookId">, actor: ActorCtx) {
  const created = await db.transaction(async (tx) => {
    const [book] = await tx.select({ id: books.id }).from(books).where(eq(books.id, bookId));
    if (!book) throw notFound("Book not found");
    const [row] = await tx.insert(bookCopies).values({ ...input, bookId }).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_book_copy",
      entityType: "book_copy",
      entityId: row!.id,
      details: { after: row },
      ip: actor.ip,
    });
    return row!;
  });
  clearStatsCache();
  return { ...created, createdAt: created.createdAt.toISOString(), updatedAt: created.updatedAt.toISOString() };
}

export async function updateBookCopy(
  copyId: string,
  input: Partial<Omit<BookCopyInput, "bookId">>,
  actor: ActorCtx,
) {
  const updated = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(bookCopies).where(eq(bookCopies.id, copyId));
    if (!before) throw notFound("Copy not found");
    const [after] = await tx.update(bookCopies).set(input).where(eq(bookCopies.id, copyId)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_book_copy",
      entityType: "book_copy",
      entityId: copyId,
      details: { before, after },
      ip: actor.ip,
    });
    return after!;
  });
  clearStatsCache();
  return { ...updated, createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() };
}

export async function deleteBookCopy(copyId: string, actor: ActorCtx) {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(bookCopies).where(eq(bookCopies.id, copyId));
    if (!before) throw notFound("Copy not found");
    if (before.status === "loaned" || before.status === "reserved") {
      throw unprocessable("Cannot delete a copy that is currently reserved or loaned", "COPY_IN_USE");
    }
    await tx.delete(bookCopies).where(eq(bookCopies.id, copyId));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_book_copy",
      entityType: "book_copy",
      entityId: copyId,
      details: { before },
      ip: actor.ip,
    });
  });
  clearStatsCache();
}

// ---------------------------------------------------------------------------
// Rescued Books
// ---------------------------------------------------------------------------

export async function listAdminRescuedBooks(query: AdminListQuery) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q
    ? or(
        ilike(rescuedBooks.titleAr, `%${q}%`),
        ilike(rescuedBooks.titleEn, `%${q}%`),
        ilike(rescuedBooks.authorAr, `%${q}%`),
        ilike(rescuedBooks.authorEn, `%${q}%`),
      )
    : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(rescuedBooks)
      .where(where)
      .orderBy(desc(rescuedBooks.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(rescuedBooks).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() })),
    total,
    { page, limit },
  );
}

export async function createRescuedBook(input: RescuedBookInput, actor: ActorCtx) {
  const row = await db.transaction(async (tx) => {
    const [created] = await tx.insert(rescuedBooks).values(input).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_rescued_book",
      entityType: "rescued_book",
      entityId: created!.id,
      details: { after: created },
      ip: actor.ip,
    });
    return created!;
  });
  clearStatsCache();
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export async function updateRescuedBook(id: string, input: Partial<RescuedBookInput>, actor: ActorCtx) {
  const { before, after } = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(rescuedBooks).where(eq(rescuedBooks.id, id));
    if (!prev) throw notFound("Rescued book not found");
    const [next] = await tx.update(rescuedBooks).set(input).where(eq(rescuedBooks.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_rescued_book",
      entityType: "rescued_book",
      entityId: id,
      details: { before: prev, after: next },
      ip: actor.ip,
    });
    return { before: prev, after: next! };
  });
  if (before.imagePublicId && input.imagePublicId !== undefined && input.imagePublicId !== before.imagePublicId) {
    await deleteCloudinaryImage(before.imagePublicId);
  }
  clearStatsCache();
  return { ...after, createdAt: after.createdAt.toISOString(), updatedAt: after.updatedAt.toISOString() };
}

export async function deleteRescuedBook(id: string, actor: ActorCtx) {
  const before = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(rescuedBooks).where(eq(rescuedBooks.id, id));
    if (!prev) throw notFound("Rescued book not found");
    await tx.delete(rescuedBooks).where(eq(rescuedBooks.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_rescued_book",
      entityType: "rescued_book",
      entityId: id,
      details: { before: prev },
      ip: actor.ip,
    });
    return prev;
  });
  await deleteCloudinaryImage(before.imagePublicId);
  clearStatsCache();
}

// ---------------------------------------------------------------------------
// Events & Registrations
// ---------------------------------------------------------------------------

export async function listAdminEvents(query: AdminListQuery) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q ? or(ilike(events.titleAr, `%${q}%`), ilike(events.titleEn, `%${q}%`)) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(events)
      .where(where)
      .orderBy(desc(events.eventDate))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(events).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((e) => ({
      ...e,
      eventDate: e.eventDate.toISOString(),
      endDate: iso(e.endDate),
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    })),
    total,
    { page, limit },
  );
}

export async function createEvent(input: EventInput, actor: ActorCtx) {
  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(events)
      .values({
        ...input,
        eventDate: new Date(input.eventDate),
        endDate: input.endDate ? new Date(input.endDate) : null,
      })
      .returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_event",
      entityType: "event",
      entityId: created!.id,
      details: { after: created },
      ip: actor.ip,
    });
    return created!;
  });
  clearStatsCache();
  return {
    ...row,
    eventDate: row.eventDate.toISOString(),
    endDate: iso(row.endDate),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updateEvent(id: string, input: Partial<EventInput>, actor: ActorCtx) {
  const { before, after } = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(events).where(eq(events.id, id));
    if (!prev) throw notFound("Event not found");
    const patch: Record<string, unknown> = { ...input };
    if (input.eventDate !== undefined) patch.eventDate = new Date(input.eventDate);
    if (input.endDate !== undefined) patch.endDate = input.endDate ? new Date(input.endDate) : null;
    const [next] = await tx.update(events).set(patch).where(eq(events.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_event",
      entityType: "event",
      entityId: id,
      details: { before: prev, after: next },
      ip: actor.ip,
    });
    return { before: prev, after: next! };
  });
  if (before.imagePublicId && input.imagePublicId !== undefined && input.imagePublicId !== before.imagePublicId) {
    await deleteCloudinaryImage(before.imagePublicId);
  }
  clearStatsCache();
  return {
    ...after,
    eventDate: after.eventDate.toISOString(),
    endDate: iso(after.endDate),
    createdAt: after.createdAt.toISOString(),
    updatedAt: after.updatedAt.toISOString(),
  };
}

export async function deleteEvent(id: string, actor: ActorCtx) {
  const before = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(events).where(eq(events.id, id));
    if (!prev) throw notFound("Event not found");
    await tx.delete(events).where(eq(events.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_event",
      entityType: "event",
      entityId: id,
      details: { before: prev },
      ip: actor.ip,
    });
    return prev;
  });
  await deleteCloudinaryImage(before.imagePublicId);
  clearStatsCache();
}

export async function listEventRegistrations(eventId: string): Promise<AdminEventRegistrationItem[]> {
  const [ev] = await db.select({ id: events.id }).from(events).where(eq(events.id, eventId));
  if (!ev) throw notFound("Event not found");
  const rows = await db
    .select()
    .from(eventRegistrations)
    .where(eq(eventRegistrations.eventId, eventId))
    .orderBy(desc(eventRegistrations.createdAt));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function updateEventRegistration(
  id: string,
  input: { attended?: boolean; status?: "confirmed" | "cancelled" },
  actor: ActorCtx,
) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(eventRegistrations).where(eq(eventRegistrations.id, id)).for("update");
    if (!before) throw notFound("Registration not found");

    const [after] = await tx.update(eventRegistrations).set(input).where(eq(eventRegistrations.id, id)).returning();
    if (input.status && input.status !== before.status) {
      const [countRow] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(eventRegistrations)
        .where(and(eq(eventRegistrations.eventId, before.eventId), eq(eventRegistrations.status, "confirmed")));
      await tx.update(events).set({ registeredCount: countRow?.count ?? 0 }).where(eq(events.id, before.eventId));
    }

    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_event_registration",
      entityType: "event_registration",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return { ...after!, createdAt: after!.createdAt.toISOString() };
  });
}

// ---------------------------------------------------------------------------
// Articles & Podcast
// ---------------------------------------------------------------------------

export async function listAdminArticles(query: AdminListQuery) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q ? or(ilike(articles.titleAr, `%${q}%`), ilike(articles.titleEn, `%${q}%`)) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(articles)
      .where(where)
      .orderBy(desc(articles.publishedAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(articles).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;
  return toPage(
    rows.map((a) => ({
      ...a,
      publishedAt: a.publishedAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
    total,
    { page, limit },
  );
}

export async function createArticle(input: ArticleInput, actor: ActorCtx) {
  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(articles)
      .values({
        ...input,
        publishedAt: input.publishedAt ? new Date(input.publishedAt) : new Date(),
      })
      .returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_article",
      entityType: "article",
      entityId: created!.id,
      details: { after: created },
      ip: actor.ip,
    });
    return created!;
  });
  return {
    ...row,
    publishedAt: row.publishedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updateArticle(id: string, input: Partial<ArticleInput>, actor: ActorCtx) {
  const { before, after } = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(articles).where(eq(articles.id, id));
    if (!prev) throw notFound("Article not found");
    const patch: Record<string, unknown> = { ...input };
    if (input.publishedAt !== undefined) patch.publishedAt = new Date(input.publishedAt);
    const [next] = await tx.update(articles).set(patch).where(eq(articles.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_article",
      entityType: "article",
      entityId: id,
      details: { before: prev, after: next },
      ip: actor.ip,
    });
    return { before: prev, after: next! };
  });
  if (before.imagePublicId && input.imagePublicId !== undefined && input.imagePublicId !== before.imagePublicId) {
    await deleteCloudinaryImage(before.imagePublicId);
  }
  return {
    ...after,
    publishedAt: after.publishedAt.toISOString(),
    createdAt: after.createdAt.toISOString(),
    updatedAt: after.updatedAt.toISOString(),
  };
}

export async function deleteArticle(id: string, actor: ActorCtx) {
  const before = await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(articles).where(eq(articles.id, id));
    if (!prev) throw notFound("Article not found");
    await tx.delete(articles).where(eq(articles.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_article",
      entityType: "article",
      entityId: id,
      details: { before: prev },
      ip: actor.ip,
    });
    return prev;
  });
  await deleteCloudinaryImage(before.imagePublicId);
}

// ---------------------------------------------------------------------------
// Partners
// ---------------------------------------------------------------------------

export async function listAdminPartners(query: AdminListQuery): Promise<Paginated<AdminPartnerItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const conditions = [];
  if (query.status) conditions.push(eq(partners.status, query.status as "inquiry" | "active" | "archived"));
  if (q) conditions.push(or(ilike(partners.organizationName, `%${q}%`), ilike(partners.email, `%${q}%`)));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(partners)
      .where(where)
      .orderBy(desc(partners.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db.select({ total: sql<number>`count(*)::int` }).from(partners).where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  return toPage(
    rows.map((p) => ({
      id: p.id,
      organizationName: p.organizationName,
      contactName: p.contactName,
      email: p.email,
      websiteUrl: p.websiteUrl,
      partnershipType: p.partnershipType,
      descriptionAr: p.descriptionAr,
      descriptionEn: p.descriptionEn,
      isPublic: p.isPublic,
      status: p.status,
      staffNotes: p.staffNotes,
      isDemo: p.isDemo,
      createdAt: p.createdAt.toISOString(),
    })),
    total,
    { page, limit },
  );
}

export async function createPartner(input: PartnerInput, actor: ActorCtx) {
  const row = await db.transaction(async (tx) => {
    const [created] = await tx.insert(partners).values(input).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "create_partner",
      entityType: "partner",
      entityId: created!.id,
      details: { after: created },
      ip: actor.ip,
    });
    return created!;
  });
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export async function updatePartner(id: string, input: Partial<PartnerInput>, actor: ActorCtx) {
  const row = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(partners).where(eq(partners.id, id));
    if (!before) throw notFound("Partner not found");
    const [after] = await tx.update(partners).set(input).where(eq(partners.id, id)).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_partner",
      entityType: "partner",
      entityId: id,
      details: { before, after },
      ip: actor.ip,
    });
    return after!;
  });
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export async function deletePartner(id: string, actor: ActorCtx) {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(partners).where(eq(partners.id, id));
    if (!before) throw notFound("Partner not found");
    await tx.delete(partners).where(eq(partners.id, id));
    await recordAudit(tx, {
      actorId: actor.id,
      action: "delete_partner",
      entityType: "partner",
      entityId: id,
      details: { before },
      ip: actor.ip,
    });
  });
}
