import type { SiteContent } from "@phoenix/shared";
import { headers } from "next/headers";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cache } from "react";

import { isPreviewToken, PREVIEW_HEADER } from "@/lib/preview";
import { applySiteContent, type Messages } from "@/lib/site-content";

import { routing } from "./routing";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

/** The admin's copy and photo overrides; once per request, and the defaults alone if the API is down. */
const loadSiteContent = cache(async (): Promise<SiteContent | null> => {
  try {
    const res = await fetch(new URL("/api/site-content", API_URL), { cache: "no-store" });
    return res.ok ? ((await res.json()) as SiteContent) : null;
  } catch {
    return null;
  }
});

/** An admin's unsaved draft, when the page is rendered inside the editor's live preview. */
const loadPreview = cache(async (token: string): Promise<SiteContent | null> => {
  try {
    const res = await fetch(new URL(`/api/site-content/preview/${encodeURIComponent(token)}`, API_URL), {
      cache: "no-store",
    });
    return res.ok ? ((await res.json()) as SiteContent) : null;
  } catch {
    return null;
  }
});

async function previewToken(): Promise<string | null> {
  try {
    const token = (await headers()).get(PREVIEW_HEADER);
    return isPreviewToken(token) ? token : null;
  } catch {
    return null; // Outside a request (build time): no preview.
  }
}

async function contentForRequest(): Promise<SiteContent | null> {
  const token = await previewToken();
  return (token && (await loadPreview(token))) || loadSiteContent();
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const defaults = (await import(`../messages/${locale}.json`)).default as Messages;

  return {
    locale,
    messages: applySiteContent(defaults, locale, await contentForRequest()),
    timeZone: "Asia/Gaza",
  };
});
