import type {
  Article,
  ArticleListItem,
  articleListQuerySchema,
  EventItem,
  eventListQuerySchema,
  Paginated,
  PublicPartner,
} from "@phoenix/shared";
import { and, asc, count, desc, eq, gte, lt, ne, or, sql } from "drizzle-orm";
import type { z } from "zod";

import { db } from "../../db";
import { articles, events, partners } from "../../db/schema";
import { notFound } from "../../lib/errors";
import { pageOffset, toPage } from "../../lib/pagination";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

const eventColumns = {
  id: events.id,
  slug: events.slug,
  titleAr: events.titleAr,
  titleEn: events.titleEn,
  category: events.category,
  descriptionAr: events.descriptionAr,
  descriptionEn: events.descriptionEn,
  eventDate: events.eventDate,
  endDate: events.endDate,
  locationAr: events.locationAr,
  locationEn: events.locationEn,
  targetAudienceAr: events.targetAudienceAr,
  targetAudienceEn: events.targetAudienceEn,
  capacity: events.capacity,
  registeredCount: events.registeredCount,
  imageUrl: events.imageUrl,
  status: events.status,
  isDemo: events.isDemo,
};

type EventRow = Awaited<ReturnType<typeof selectEvents>>[number];
const selectEvents = () => db.select(eventColumns).from(events);

const toEventItem = (row: EventRow): EventItem => ({
  ...row,
  eventDate: row.eventDate.toISOString(),
  endDate: row.endDate?.toISOString() ?? null,
  spotsLeft: Math.max(0, row.capacity - row.registeredCount),
});

export async function listEvents(query: z.output<typeof eventListQuerySchema>): Promise<Paginated<EventItem>> {
  const now = new Date();
  // Cancelled future events stay listed (with their status) so visitors learn about the change.
  const when = {
    upcoming: and(gte(events.eventDate, now), ne(events.status, "completed")),
    past: or(lt(events.eventDate, now), eq(events.status, "completed")),
    all: undefined,
  }[query.when];
  const where = and(when, query.category ? eq(events.category, query.category) : undefined);
  const order = query.when === "upcoming" ? asc(events.eventDate) : desc(events.eventDate);

  const [rows, [total]] = await Promise.all([
    selectEvents().where(where).orderBy(order, asc(events.id)).limit(query.limit).offset(pageOffset(query)),
    db.select({ n: count() }).from(events).where(where),
  ]);
  return toPage(rows.map(toEventItem), total!.n, query);
}

export async function getEvent(slug: string): Promise<EventItem> {
  const [row] = await selectEvents().where(eq(events.slug, slug));
  if (!row) throw notFound("Event not found");
  return toEventItem(row);
}

// ---------------------------------------------------------------------------
// Articles and podcast episodes
// ---------------------------------------------------------------------------

const articleListColumns = {
  id: articles.id,
  slug: articles.slug,
  kind: articles.kind,
  titleAr: articles.titleAr,
  titleEn: articles.titleEn,
  excerptAr: articles.excerptAr,
  excerptEn: articles.excerptEn,
  authorNameAr: articles.authorNameAr,
  authorNameEn: articles.authorNameEn,
  imageUrl: articles.imageUrl,
  audioUrl: articles.audioUrl,
  durationMinutes: articles.durationMinutes,
  publishedAt: articles.publishedAt,
  isDemo: articles.isDemo,
};

// Scheduled articles (published_at in the future) stay hidden until their time.
const isPublic = () => and(eq(articles.published, true), sql`${articles.publishedAt} <= now()`);

export async function listArticles(
  query: z.output<typeof articleListQuerySchema>,
): Promise<Paginated<ArticleListItem>> {
  const where = and(
    isPublic(),
    query.kind ? eq(articles.kind, query.kind) : undefined,
    query.excludePodcast ? ne(articles.kind, "podcast") : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db
      .select(articleListColumns)
      .from(articles)
      .where(where)
      .orderBy(desc(articles.publishedAt), asc(articles.id))
      .limit(query.limit)
      .offset(pageOffset(query)),
    db.select({ n: count() }).from(articles).where(where),
  ]);
  return toPage(
    rows.map((r) => ({ ...r, publishedAt: r.publishedAt.toISOString() })),
    total!.n,
    query,
  );
}

export async function getArticle(slug: string): Promise<Article> {
  const [row] = await db
    .select({ ...articleListColumns, contentAr: articles.contentAr, contentEn: articles.contentEn })
    .from(articles)
    .where(and(eq(articles.slug, slug), isPublic()));
  if (!row) throw notFound("Article not found");
  return { ...row, publishedAt: row.publishedAt.toISOString() };
}

// ---------------------------------------------------------------------------
// Partners
// ---------------------------------------------------------------------------

/** Only approved, active partners. Contact names and emails stay private. */
export function listPublicPartners(): Promise<PublicPartner[]> {
  return db
    .select({
      id: partners.id,
      organizationName: partners.organizationName,
      websiteUrl: partners.websiteUrl,
      partnershipType: partners.partnershipType,
      descriptionAr: partners.descriptionAr,
      descriptionEn: partners.descriptionEn,
      isDemo: partners.isDemo,
    })
    .from(partners)
    .where(and(eq(partners.isPublic, true), eq(partners.status, "active")))
    .orderBy(asc(partners.organizationName));
}
