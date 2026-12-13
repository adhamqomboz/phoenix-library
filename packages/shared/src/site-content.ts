import { z } from "zod";

// Admin overrides for the site's own copy and photographs, layered over the defaults in
// apps/web/src/messages at request time. Only what differs from the defaults is stored.

/** A message path such as "home.hero.title": dot-separated identifiers. */
export const SITE_CONTENT_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/;

export const SITE_CONTENT_LIMITS = {
  keyMax: 200,
  textMax: 10_000,
  urlMax: 1000,
  entriesMax: 3000,
} as const;

export interface SiteContent {
  /** Per language: message path → replacement text. */
  text: { ar: Record<string, string>; en: Record<string, string> };
  /** Photo key (e.g. "childrenHall") → replacement image URL, the same in both languages. */
  images: Record<string, string>;
  updatedAt: string | null;
}

export const EMPTY_SITE_CONTENT: SiteContent = { text: { ar: {}, en: {} }, images: {}, updatedAt: null };

const contentKey = z.string().max(SITE_CONTENT_LIMITS.keyMax).regex(SITE_CONTENT_KEY_PATTERN);
const textMap = z
  .record(contentKey, z.string().max(SITE_CONTENT_LIMITS.textMax))
  .refine((m) => Object.keys(m).length <= SITE_CONTENT_LIMITS.entriesMax, "Too many entries");

/** A site image is either one of the bundled photos or an absolute http(s) URL (e.g. a Cloudinary upload). */
const imageUrl = z
  .string()
  .trim()
  .max(SITE_CONTENT_LIMITS.urlMax)
  .refine((v) => /^\/images\/[\w./-]+$/.test(v) || /^https?:\/\/\S+$/.test(v), "Must be an http(s) URL");

export const updateSiteContentSchema = z.object({
  text: z.object({ ar: textMap, en: textMap }),
  images: z.record(z.string().max(100).regex(/^[A-Za-z]\w*$/), imageUrl),
});

export type UpdateSiteContentInput = z.output<typeof updateSiteContentSchema>;

/** Names of the `{placeholders}` a message uses. */
export function messagePlaceholders(message: string): string[] {
  return [...new Set([...message.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g)].map((m) => m[1]!))];
}

/**
 * Why an override cannot replace its default, or null when it can: braces must balance and it may
 * only use placeholders the default provides (the page fills those in, nothing else).
 */
export function overrideProblem(override: string, fallback: string): "braces" | "placeholder" | null {
  let depth = 0;
  for (const ch of override) {
    if (ch === "{") depth++;
    else if (ch === "}" && --depth < 0) return "braces";
  }
  if (depth !== 0) return "braces";
  const allowed = new Set(messagePlaceholders(fallback));
  return messagePlaceholders(override).every((p) => allowed.has(p)) ? null : "placeholder";
}
