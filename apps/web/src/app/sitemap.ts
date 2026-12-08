import type { ArticleListItem, BookListItem, EventItem, Paginated } from "@phoenix/shared";
import type { MetadataRoute } from "next";

import { apiGetOrNull } from "@/lib/api-server";

const STATIC_PATHS = ["", "/about", "/catalog", "/archive", "/events", "/journal", "/podcast", "/support", "/contact"];
const LOCALES = ["ar", "en"] as const;

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of LOCALES) {
    for (const path of STATIC_PATHS) {
      entries.push({
        url: `${siteUrl}/${locale}${path}`,
        lastModified: now,
        changeFrequency: path === "" ? "daily" : "weekly",
        priority: path === "" ? 1 : 0.8,
      });
    }
  }

  const [books, events, articles] = await Promise.all([
    apiGetOrNull<Paginated<BookListItem>>("/books", { query: { limit: 100 } }),
    apiGetOrNull<Paginated<EventItem>>("/events", { query: { when: "all", limit: 100 } }),
    apiGetOrNull<Paginated<ArticleListItem>>("/articles", { query: { excludePodcast: "true", limit: 100 } }),
  ]);

  for (const locale of LOCALES) {
    for (const book of books?.data ?? []) {
      entries.push({ url: `${siteUrl}/${locale}/catalog/${book.slug}`, lastModified: now, priority: 0.7 });
    }
    for (const event of events?.data ?? []) {
      entries.push({ url: `${siteUrl}/${locale}/events/${event.slug}`, lastModified: now, priority: 0.7 });
    }
    for (const article of articles?.data ?? []) {
      entries.push({ url: `${siteUrl}/${locale}/journal/${article.slug}`, lastModified: now, priority: 0.6 });
    }
  }

  return entries;
}
