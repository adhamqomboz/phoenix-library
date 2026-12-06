import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db, pool } from "../src/db";
import {
  bookCopies,
  books,
  contactMessages,
  donationRequests,
  eventRegistrations,
  events,
  loans,
  reservations,
  users,
} from "../src/db/schema";
import { pgErrorCode, resetDb } from "./helpers/db";

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

async function createReader(email = "reader@example.org") {
  const [user] = await db.insert(users).values({ email, passwordHash: "x" }).returning();
  return user!;
}

async function createBookWithCopy() {
  const [book] = await db
    .insert(books)
    .values({ slug: "test-book", titleAr: "كتاب", titleEn: "Book", authorNameAr: "مؤلف", authorNameEn: "Author" })
    .returning();
  const [copy] = await db.insert(bookCopies).values({ bookId: book!.id, inventoryCode: "T-001" }).returning();
  return { book: book!, copy: copy! };
}

describe("database constraints", () => {
  beforeEach(resetDb);
  afterAll(() => pool.end());

  it("allows only one active reservation per copy", async () => {
    const a = await createReader("a@example.org");
    const b = await createReader("b@example.org");
    const { book, copy } = await createBookWithCopy();

    await db.insert(reservations).values({ bookId: book.id, copyId: copy.id, userId: a.id });
    const second = db.insert(reservations).values({ bookId: book.id, copyId: copy.id, userId: b.id });
    expect(await pgErrorCode(second)).toBe(UNIQUE_VIOLATION);

    // A cancelled reservation does not block a new one.
    await db.update(reservations).set({ status: "cancelled" });
    await db.insert(reservations).values({ bookId: book.id, copyId: copy.id, userId: b.id });
  });

  it("allows only one active loan per copy", async () => {
    const reader = await createReader();
    const { book, copy } = await createBookWithCopy();
    const due = new Date(Date.now() + 14 * 86_400_000);

    await db.insert(loans).values({ bookId: book.id, copyId: copy.id, userId: reader.id, dueDate: due });
    const second = db.insert(loans).values({ bookId: book.id, copyId: copy.id, userId: reader.id, dueDate: due });
    expect(await pgErrorCode(second)).toBe(UNIQUE_VIOLATION);
  });

  it("rejects unknown status values", async () => {
    const { copy } = await createBookWithCopy();
    const bad = db.execute(`UPDATE book_copies SET status = 'on_fire' WHERE id = '${copy.id}'`);
    expect(await pgErrorCode(bad)).toBe(CHECK_VIOLATION);
  });

  it("requires lower-case emails and a login method on users", async () => {
    expect(await pgErrorCode(db.insert(users).values({ email: "Upper@Example.org", passwordHash: "x" }))).toBe(
      CHECK_VIOLATION,
    );
    expect(await pgErrorCode(db.insert(users).values({ email: "nologin@example.org" }))).toBe(CHECK_VIOLATION);
  });

  it("enforces the public form limits from migration 0001", async () => {
    const tooLong = db
      .insert(contactMessages)
      .values({ fullName: "Visitor", email: "v@example.org", subject: "Hi", message: "x".repeat(5001) });
    expect(await pgErrorCode(tooLong)).toBe(CHECK_VIOLATION);

    const badEmail = db.insert(donationRequests).values({ donorName: "Donor", email: "not-an-email" });
    expect(await pgErrorCode(badEmail)).toBe(CHECK_VIOLATION);

    const tooMany = db
      .insert(donationRequests)
      .values({ donorName: "Donor", email: "d@example.org", quantity: 10_001 });
    expect(await pgErrorCode(tooMany)).toBe(CHECK_VIOLATION);
  });

  it("registers an email only once per event, case-insensitively", async () => {
    const [event] = await db
      .insert(events)
      .values({ slug: "e", titleAr: "ف", titleEn: "E", eventDate: new Date(Date.now() + 86_400_000) })
      .returning();
    await db.insert(eventRegistrations).values({ eventId: event!.id, fullName: "Guest", email: "guest@example.org" });
    const dup = db
      .insert(eventRegistrations)
      .values({ eventId: event!.id, fullName: "Guest", email: "GUEST@example.org" });
    expect(await pgErrorCode(dup)).toBe(UNIQUE_VIOLATION);
  });

  it("finds books by Arabic or English words", async () => {
    await createBookWithCopy();
    const search = (q: string) =>
      db.execute(`SELECT slug FROM books WHERE search_vector @@ plainto_tsquery('simple', '${q}')`);
    expect((await search("كتاب")).rows).toHaveLength(1);
    expect((await search("author")).rows).toHaveLength(1);
    expect((await search("missing")).rows).toHaveLength(0);
  });
});
