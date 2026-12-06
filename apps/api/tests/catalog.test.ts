import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { db, pool } from "../src/db";
import {
  articles,
  bookCopies,
  books,
  categories,
  events,
  partners,
  rescuedBooks,
  siteSettings,
} from "../src/db/schema";
import { toPrefixTsQuery } from "../src/modules/catalog/catalog.service";
import { clearStatsCache } from "../src/modules/site/site.service";
import { resetDb } from "./helpers/db";

const app = createApp();
const get = (path: string) => request(app).get(`/api${path}`);
const DAY = 86_400_000;

async function seedCatalog() {
  const [cat] = await db
    .insert(categories)
    .values({ slug: "poetry", nameAr: "شعر", nameEn: "Poetry", sortOrder: 1 })
    .returning();
  const base = { authorNameAr: "محمود درويش", authorNameEn: "Mahmoud Darwish", categoryId: cat!.id };
  const [visible, , rare] = await db
    .insert(books)
    .values([
      {
        ...base,
        slug: "visible",
        titleAr: "في حضرة الغياب",
        titleEn: "In the Presence of Absence",
        publicationYear: 2006,
      },
      { ...base, slug: "archived", titleAr: "كتاب مؤرشف", titleEn: "Archived Book", archived: true },
      { ...base, slug: "rare", titleAr: "مخطوطة", titleEn: "Manuscript", isRare: true, categoryId: null },
    ])
    .returning();
  await db.insert(bookCopies).values([
    { bookId: visible!.id, inventoryCode: "V-1", status: "available" },
    { bookId: visible!.id, inventoryCode: "V-2", status: "loaned" },
    { bookId: visible!.id, inventoryCode: "V-3", status: "lost" },
    { bookId: rare!.id, inventoryCode: "R-1", status: "reference_only" },
  ]);
  return { visible: visible!, rare: rare! };
}

beforeEach(async () => {
  await resetDb();
  clearStatsCache();
});
afterAll(() => pool.end());

describe("books", () => {
  it("lists only non-archived books, with copy counts that ignore lost copies", async () => {
    await seedCatalog();
    const res = await get("/books?sort=title_en");

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 });
    const visible = res.body.data.find((b: { slug: string }) => b.slug === "visible");
    expect(visible).toMatchObject({ availableCopies: 1, totalCopies: 2, category: { slug: "poetry" } });
    expect(res.body.data.map((b: { slug: string }) => b.slug)).not.toContain("archived");
  });

  it("searches Arabic and English by word prefix", async () => {
    await seedCatalog();
    const slugs = async (q: string) =>
      (await get(`/books?q=${encodeURIComponent(q)}`)).body.data.map((b: { slug: string }) => b.slug);

    expect(await slugs("حضرة")).toEqual(["visible"]);
    expect(await slugs("درو")).toEqual(expect.arrayContaining(["visible", "rare"]));
    expect(await slugs("presen absen")).toEqual(["visible"]);
    expect(await slugs("Archived")).toEqual([]);
    expect(await slugs("'); DROP TABLE books; --")).toEqual([]);
    expect(await slugs("!!!")).toHaveLength(2); // nothing searchable: no filter
  });

  it("filters by category, rarity and language, and pages through results", async () => {
    await seedCatalog();
    expect((await get("/books?category=poetry")).body.meta.total).toBe(1);
    expect((await get("/books?rare=true")).body.data[0].slug).toBe("rare");
    expect((await get("/books?rare=false")).body.data[0].slug).toBe("visible");
    expect((await get("/books?language=en")).body.meta.total).toBe(0);

    const page2 = await get("/books?limit=1&page=2&sort=title_en");
    expect(page2.body.meta).toEqual({ page: 2, limit: 1, total: 2 });
    // "In the Presence…" sorts before "Manuscript".
    expect(page2.body.data[0].slug).toBe("rare");
  });

  it("rejects invalid filters", async () => {
    expect((await get("/books?limit=101")).status).toBe(422);
    expect((await get("/books?language=fr")).status).toBe(422);
    expect((await get("/books?sort=random")).status).toBe(422);
  });

  it("shows a book with its copies, hiding lost ones, and 404s archived books", async () => {
    await seedCatalog();
    const res = await get("/books/visible");
    expect(res.status).toBe(200);
    expect(res.body.copies.map((c: { inventoryCode: string }) => c.inventoryCode)).toEqual(["V-1", "V-2"]);
    expect(res.body.copies[0]).not.toHaveProperty("notes");

    expect((await get("/books/archived")).status).toBe(404);
    expect((await get("/books/missing")).status).toBe(404);
  });

  it("counts only non-archived books per category", async () => {
    await seedCatalog();
    const res = await get("/categories");
    expect(res.body).toEqual([expect.objectContaining({ slug: "poetry", bookCount: 1 })]);
  });
});

describe("prefix search query builder", () => {
  it("keeps only letters and digits", () => {
    expect(toPrefixTsQuery("Ibn  Khaldun!")).toBe("ibn:* & khaldun:*");
    expect(toPrefixTsQuery("محمود-درويش")).toBe("محمود:* & درويش:*");
    expect(toPrefixTsQuery("' | & ! :*")).toBeUndefined();
  });
});

describe("content", () => {
  it("publishes only approved rescued books", async () => {
    const { visible } = await seedCatalog();
    await db.insert(rescuedBooks).values([
      { slug: "approved", bookId: visible.id, titleAr: "أ", titleEn: "A", authorAr: "م", authorEn: "M" },
      { slug: "pending", titleAr: "ب", titleEn: "B", authorAr: "م", authorEn: "M", approvedForPublication: false },
    ]);
    const res = await get("/rescued-books");
    expect(res.body.data).toEqual([expect.objectContaining({ slug: "approved", bookSlug: "visible" })]);
  });

  it("splits events into upcoming and past", async () => {
    const event = { titleAr: "ف", titleEn: "E", capacity: 10, registeredCount: 4 };
    await db.insert(events).values([
      { ...event, slug: "soon", eventDate: new Date(Date.now() + DAY) },
      { ...event, slug: "later", eventDate: new Date(Date.now() + 5 * DAY) },
      { ...event, slug: "done", eventDate: new Date(Date.now() - DAY), status: "completed" },
    ]);

    const upcoming = await get("/events");
    expect(upcoming.body.data.map((e: { slug: string }) => e.slug)).toEqual(["soon", "later"]);
    expect(upcoming.body.data[0].spotsLeft).toBe(6);
    expect((await get("/events?when=past")).body.data.map((e: { slug: string }) => e.slug)).toEqual(["done"]);
    expect((await get("/events/done")).status).toBe(200);
    expect((await get("/events/missing")).status).toBe(404);
  });

  it("hides unpublished and scheduled articles, and filters podcasts", async () => {
    const article = { titleAr: "م", titleEn: "A", contentEn: "Full text" };
    await db.insert(articles).values([
      { ...article, slug: "live", kind: "article" },
      { ...article, slug: "episode", kind: "podcast", durationMinutes: 20 },
      { ...article, slug: "draft", published: false },
      { ...article, slug: "scheduled", publishedAt: new Date(Date.now() + DAY) },
    ]);

    const slugs = async (q: string) =>
      (await get(`/articles${q}`)).body.data.map((a: { slug: string }) => a.slug).sort();
    expect(await slugs("")).toEqual(["episode", "live"]);
    expect(await slugs("?kind=podcast")).toEqual(["episode"]);
    expect(await slugs("?excludePodcast=true")).toEqual(["live"]);

    const list = await get("/articles");
    expect(list.body.data[0]).not.toHaveProperty("contentEn");
    expect((await get("/articles/live")).body.contentEn).toBe("Full text");
    expect((await get("/articles/draft")).status).toBe(404);
    expect((await get("/articles/scheduled")).status).toBe(404);
  });

  it("lists only public, active partners without their contact details", async () => {
    await db.insert(partners).values([
      {
        organizationName: "Public Partner",
        email: "p@example.org",
        contactName: "Ms P",
        isPublic: true,
        status: "active",
      },
      { organizationName: "Inquiry", isPublic: false, status: "inquiry" },
      { organizationName: "Hidden Active", isPublic: false, status: "active" },
    ]);
    const res = await get("/partners");
    expect(res.body).toHaveLength(1);
    expect(res.body[0].organizationName).toBe("Public Partner");
    expect(res.body[0]).not.toHaveProperty("email");
    expect(res.body[0]).not.toHaveProperty("contactName");
  });
});

describe("site", () => {
  it("returns public counts", async () => {
    await seedCatalog();
    const res = await get("/stats");
    expect(res.body).toEqual({ booksCount: 2, copiesCount: 3, rescuedCount: 0, eventsCount: 0, readersCount: 0 });
  });

  it("exposes only allow-listed settings", async () => {
    await db.insert(siteSettings).values([
      { key: "max_renewals", value: { count: 2 } },
      { key: "reservation_pickup_days", value: { days: 3 } },
      { key: "internal_secret", value: { x: 1 } },
    ]);
    const res = await get("/settings/public");
    expect(res.body).toEqual({ max_renewals: { count: 2 } });
  });
});
