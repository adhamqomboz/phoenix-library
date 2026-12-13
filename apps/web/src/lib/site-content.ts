import { overrideProblem, type SiteContent } from "@phoenix/shared";

import { PHOTO_KEYS } from "./phoenix-media";

// The site's copy is the next-intl messages in src/messages; admins override single strings
// and photos from the "Site Content" panel. Both the request config and the editor use these.

export type Messages = { [key: string]: string | Messages };

/** { home: { title: "…" } } → { "home.title": "…" } */
export function flattenMessages(messages: Messages, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[path] = value;
    else Object.assign(out, flattenMessages(value, path));
  }
  return out;
}

function setPath(target: Messages, path: string, value: string) {
  const parts = path.split(".");
  let node = target;
  for (const part of parts.slice(0, -1)) {
    const next = node[part];
    if (typeof next !== "object") return;
    node = next;
  }
  node[parts.at(-1)!] = value;
}

/**
 * The defaults with the admin's overrides on top. An override only replaces a string that exists in
 * the defaults and keeps its placeholders, so a bad edit can never break a page; it just doesn't apply.
 * Photo overrides become `media.<key>.url`, which buildPhotos reads.
 */
export function applySiteContent(defaults: Messages, locale: string, content: SiteContent | null): Messages {
  const merged = structuredClone(defaults);
  const flat = flattenMessages(defaults);
  const text = content?.text[locale === "en" ? "en" : "ar"] ?? {};

  for (const [path, value] of Object.entries(text)) {
    const fallback = flat[path];
    if (fallback === undefined || !value.trim() || overrideProblem(value, fallback)) continue;
    setPath(merged, path, value);
  }

  const media = merged.media;
  if (content && typeof media === "object") {
    for (const key of PHOTO_KEYS) {
      const url = content.images[key];
      const entry = media[key];
      if (url && typeof entry === "object") entry.url = url;
    }
  }
  return merged;
}
