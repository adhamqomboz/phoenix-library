import { EMPTY_SITE_CONTENT, type SiteContent, type UpdateSiteContentInput } from "@phoenix/shared";
import { eq } from "drizzle-orm";

import { db } from "../../db";
import { siteSettings } from "../../db/schema";
import { recordAudit } from "../../lib/audit";
import type { ActorCtx } from "../admin/admin-catalog.service";

/** Stored as one row of site_settings; kept out of the regular settings map (see lib/settings.ts). */
export const SITE_CONTENT_KEY = "site_content";

// The web app reads this on every page render, so it is cached until the next admin save.
let cache: SiteContent | undefined;

type StoredContent = Pick<SiteContent, "text" | "images">;

function normalise(value: unknown, updatedAt: Date | null): SiteContent {
  const v = (value ?? {}) as Partial<StoredContent>;
  return {
    text: { ar: { ...v.text?.ar }, en: { ...v.text?.en } },
    images: { ...v.images },
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}

export async function getSiteContent(): Promise<SiteContent> {
  if (cache) return cache;
  const [row] = await db
    .select({ value: siteSettings.value, updatedAt: siteSettings.updatedAt })
    .from(siteSettings)
    .where(eq(siteSettings.key, SITE_CONTENT_KEY));
  cache = row ? normalise(row.value, row.updatedAt) : EMPTY_SITE_CONTENT;
  return cache;
}

/** Drops empty values: an empty field means "use the default". */
function compact(map: Record<string, string>) {
  return Object.fromEntries(Object.entries(map).filter(([, v]) => v.trim() !== ""));
}

/** Replaces every override at once: the editor always sends the full set. */
export async function replaceSiteContent(input: UpdateSiteContentInput, actor: ActorCtx): Promise<SiteContent> {
  const value: StoredContent = {
    text: { ar: compact(input.text.ar), en: compact(input.text.en) },
    images: compact(input.images),
  };

  const saved = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, SITE_CONTENT_KEY));
    const [row] = await tx
      .insert(siteSettings)
      .values({ key: SITE_CONTENT_KEY, value, updatedBy: actor.id })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } })
      .returning({ updatedAt: siteSettings.updatedAt });

    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_site_content",
      entityType: "site_settings",
      entityId: SITE_CONTENT_KEY,
      details: { changed: changedKeys(normalise(before?.value, null), value) },
      ip: actor.ip,
    });
    return normalise(value, row?.updatedAt ?? new Date());
  });

  cache = saved;
  return saved;
}

/** Which keys changed, so the audit log stays readable without copying whole pages of text. */
function changedKeys(before: StoredContent, after: StoredContent) {
  const diff = (a: Record<string, string>, b: Record<string, string>) =>
    [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
  return {
    ar: diff(before.text.ar, after.text.ar),
    en: diff(before.text.en, after.text.en),
    images: diff(before.images, after.images),
  };
}

/** For tests. */
export function clearSiteContentCache() {
  cache = undefined;
}

// ---------------------------------------------------------------------------------------------
// Live preview drafts. The editor sends its unsaved draft here as the admin types; the web app
// renders a page with it when the URL carries the draft's token. Nothing here touches the
// published content, and drafts expire on their own.

const PREVIEW_TTL_MS = 30 * 60 * 1000;
const MAX_PREVIEWS = 100;
const previews = new Map<string, { content: SiteContent; expires: number }>();

function prunePreviews(now: number) {
  for (const [token, entry] of previews) if (entry.expires <= now) previews.delete(token);
  // Oldest first (Map keeps insertion order; setPreview re-inserts on each write).
  while (previews.size > MAX_PREVIEWS) previews.delete(previews.keys().next().value!);
}

/** Stores (or replaces) the draft behind a preview token. */
export function setPreview(token: string, input: UpdateSiteContentInput): void {
  const now = Date.now();
  previews.delete(token);
  previews.set(token, {
    content: {
      text: { ar: compact(input.text.ar), en: compact(input.text.en) },
      images: compact(input.images),
      updatedAt: null,
    },
    expires: now + PREVIEW_TTL_MS,
  });
  prunePreviews(now);
}

export function getPreview(token: string): SiteContent | null {
  const entry = previews.get(token);
  if (!entry || entry.expires <= Date.now()) return null;
  return entry.content;
}

export function deletePreview(token: string): void {
  previews.delete(token);
}
