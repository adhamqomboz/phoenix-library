import { PUBLIC_SITE_SETTING_KEYS, type PublicSettings, type PublicStats } from "@phoenix/shared";
import { and, eq, inArray, ne, sql } from "drizzle-orm";

import { db } from "../../db";
import { bookCopies, books, events, rescuedBooks, siteSettings, userRoles, users } from "../../db/schema";

const STATS_TTL_MS = 5 * 60_000;
let statsCache: { value: PublicStats; expiresAt: number } | undefined;

/** Counts only; never any personal data. Cached for 5 minutes. */
export async function getPublicStats(): Promise<PublicStats> {
  if (statsCache && statsCache.expiresAt > Date.now()) return statsCache.value;

  const count = sql<number>`count(*)::int`;
  const [[b], [c], [r], [e], [u]] = await Promise.all([
    db.select({ n: count }).from(books).where(eq(books.archived, false)),
    db.select({ n: count }).from(bookCopies).where(ne(bookCopies.status, "lost")),
    db.select({ n: count }).from(rescuedBooks).where(eq(rescuedBooks.approvedForPublication, true)),
    db.select({ n: count }).from(events),
    db
      .select({ n: count })
      .from(users)
      .innerJoin(userRoles, and(eq(userRoles.userId, users.id), eq(userRoles.role, "reader")))
      .where(eq(users.isActive, true)),
  ]);

  const value = { booksCount: b!.n, copiesCount: c!.n, rescuedCount: r!.n, eventsCount: e!.n, readersCount: u!.n };
  statsCache = { value, expiresAt: Date.now() + STATS_TTL_MS };
  return value;
}

/** For tests and for admin changes that should show at once. */
export function clearStatsCache() {
  statsCache = undefined;
}

/** Only the allow-listed keys; everything else in site_settings is staff-only. */
export async function getPublicSettings(): Promise<PublicSettings> {
  const rows = await db
    .select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings)
    .where(inArray(siteSettings.key, [...PUBLIC_SITE_SETTING_KEYS]));
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as PublicSettings;
}
