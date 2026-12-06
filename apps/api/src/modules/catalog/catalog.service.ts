import type {
  BookDetail,
  BookListItem,
  bookListQuerySchema,
  Category,
  Paginated,
  PaginationQuery,
  RescuedBook,
} from "@phoenix/shared";
import { and, asc, count, desc, eq, ne, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";

import { db } from "../../db";
import { bookCopies, books, categories, rescuedBooks } from "../../db/schema";
import { notFound } from "../../lib/errors";
import { pageOffset, toPage } from "../../lib/pagination";

type ParsedBookQuery = z.output<typeof bookListQuerySchema>;

/**
 * Turns free text into a prefix query, so "درو" finds "درويش" and "prin" finds
 * "prince". Only letters and digits survive, which also makes it injection-safe
 * for to_tsquery. Returns undefined when nothing searchable is left.
 */
export function toPrefixTsQuery(text: string): string | undefined {
  const words = text.normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = words.slice(0, 8).map((w) => `${w.toLowerCase()}:*`);
  return terms.length ? terms.join(" & ") : undefined;
}

// Copies that are lost are not part of the collection any more.
const availableCopies = sql<number>`(SELECT count(*)::int FROM ${bookCopies} c WHERE c.book_id = ${books.id} AND c.status = 'available')`;
const totalCopies = sql<number>`(SELECT count(*)::int FROM ${bookCopies} c WHERE c.book_id = ${books.id} AND c.status <> 'lost')`;

const listColumns = {
  id: books.id,
  slug: books.slug,
  titleAr: books.titleAr,
  titleEn: books.titleEn,
  authorNameAr: books.authorNameAr,
  authorNameEn: books.authorNameEn,
  language: books.language,
  publicationYear: books.publicationYear,
  coverUrl: books.coverUrl,
  isRare: books.isRare,
  isFeatured: books.isFeatured,
  isRescued: books.isRescued,
  isDemo: books.isDemo,
  categorySlug: categories.slug,
  categoryNameAr: categories.nameAr,
  categoryNameEn: categories.nameEn,
  availableCopies,
  totalCopies,
};

const listQuery = () => db.select(listColumns).from(books).leftJoin(categories, eq(categories.id, books.categoryId));
type ListRow = Awaited<ReturnType<typeof listQuery>>[number];

function toListItem(row: ListRow): BookListItem {
  const { categorySlug, categoryNameAr, categoryNameEn, ...rest } = row;
  return {
    ...rest,
    category: categorySlug ? { slug: categorySlug, nameAr: categoryNameAr!, nameEn: categoryNameEn! } : null,
  };
}

export async function listCategories(): Promise<Category[]> {
  return db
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
    .leftJoin(books, and(eq(books.categoryId, categories.id), eq(books.archived, false)))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.nameEn));
}

export async function listBooks(query: ParsedBookQuery): Promise<Paginated<BookListItem>> {
  const tsQuery = query.q ? toPrefixTsQuery(query.q) : undefined;
  const match = tsQuery ? sql`${books.searchVector} @@ to_tsquery('simple', ${tsQuery})` : undefined;

  const where = and(
    eq(books.archived, false),
    match,
    query.category ? eq(categories.slug, query.category) : undefined,
    query.language ? eq(books.language, query.language) : undefined,
    query.rare === undefined ? undefined : eq(books.isRare, query.rare),
    query.rescued === undefined ? undefined : eq(books.isRescued, query.rescued),
    query.featured === undefined ? undefined : eq(books.isFeatured, query.featured),
  );

  const sort = query.sort ?? (match ? "relevance" : "newest");
  const orderBy: SQL[] = {
    relevance: match ? [sql`ts_rank(${books.searchVector}, to_tsquery('simple', ${tsQuery})) DESC`] : [],
    newest: [],
    title_ar: [asc(books.titleAr)],
    title_en: [asc(books.titleEn)],
    year: [sql`${books.publicationYear} DESC NULLS LAST`],
  }[sort];

  const [rows, [total]] = await Promise.all([
    listQuery()
      .where(where)
      .orderBy(...orderBy, desc(books.createdAt), asc(books.id))
      .limit(query.limit)
      .offset(pageOffset(query)),
    db.select({ n: count() }).from(books).leftJoin(categories, eq(categories.id, books.categoryId)).where(where),
  ]);

  return toPage(rows.map(toListItem), total!.n, query);
}

export async function getBook(slug: string): Promise<BookDetail> {
  const [row] = await db
    .select({
      ...listColumns,
      isbn: books.isbn,
      descriptionAr: books.descriptionAr,
      descriptionEn: books.descriptionEn,
      rescueStoryAr: books.rescueStoryAr,
      rescueStoryEn: books.rescueStoryEn,
    })
    .from(books)
    .leftJoin(categories, eq(categories.id, books.categoryId))
    .where(and(eq(books.slug, slug), eq(books.archived, false)));
  if (!row) throw notFound("Book not found");

  const copies = await db
    .select({
      id: bookCopies.id,
      inventoryCode: bookCopies.inventoryCode,
      condition: bookCopies.condition,
      shelfCode: bookCopies.shelfCode,
      status: bookCopies.status,
    })
    .from(bookCopies)
    .where(and(eq(bookCopies.bookId, row.id), ne(bookCopies.status, "lost")))
    .orderBy(asc(bookCopies.inventoryCode));

  const { isbn, descriptionAr, descriptionEn, rescueStoryAr, rescueStoryEn, ...listRow } = row;
  return {
    ...toListItem(listRow),
    isbn,
    descriptionAr,
    descriptionEn,
    rescueStoryAr,
    rescueStoryEn,
    copies,
  };
}

export async function listRescuedBooks(query: PaginationQuery): Promise<Paginated<RescuedBook>> {
  const where = eq(rescuedBooks.approvedForPublication, true);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: rescuedBooks.id,
        slug: rescuedBooks.slug,
        bookSlug: books.slug,
        titleAr: rescuedBooks.titleAr,
        titleEn: rescuedBooks.titleEn,
        authorAr: rescuedBooks.authorAr,
        authorEn: rescuedBooks.authorEn,
        originLocationAr: rescuedBooks.originLocationAr,
        originLocationEn: rescuedBooks.originLocationEn,
        rescuedDate: rescuedBooks.rescuedDate,
        conditionAr: rescuedBooks.conditionAr,
        conditionEn: rescuedBooks.conditionEn,
        culturalSignificanceAr: rescuedBooks.culturalSignificanceAr,
        culturalSignificanceEn: rescuedBooks.culturalSignificanceEn,
        rescueStoryAr: rescuedBooks.rescueStoryAr,
        rescueStoryEn: rescuedBooks.rescueStoryEn,
        imageUrl: rescuedBooks.imageUrl,
        isDemo: rescuedBooks.isDemo,
      })
      .from(rescuedBooks)
      // Link to the catalog page only while the book is still public.
      .leftJoin(books, and(eq(books.id, rescuedBooks.bookId), eq(books.archived, false)))
      .where(where)
      .orderBy(sql`${rescuedBooks.rescuedDate} DESC NULLS LAST`, desc(rescuedBooks.createdAt))
      .limit(query.limit)
      .offset(pageOffset(query)),
    db.select({ n: count() }).from(rescuedBooks).where(where),
  ]);
  return toPage(rows, total!.n, query);
}
