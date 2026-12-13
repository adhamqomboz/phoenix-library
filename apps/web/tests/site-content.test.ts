import { EMPTY_SITE_CONTENT, overrideProblem, type SiteContent } from "@phoenix/shared";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { buildPhotos, PHOTO_KEYS, PHOTO_URLS } from "@/lib/phoenix-media";
import { applySiteContent, flattenMessages, type Messages } from "@/lib/site-content";
import arMessages from "@/messages/ar.json";
import enMessages from "@/messages/en.json";

const ar = arMessages as Messages;

function content(text: Partial<SiteContent["text"]>, images: Record<string, string> = {}): SiteContent {
  return { ...EMPTY_SITE_CONTENT, text: { ar: {}, en: {}, ...text }, images };
}

describe("site content overrides", () => {
  it("keeps both languages in step and gives every photo its text", () => {
    expect(Object.keys(flattenMessages(ar)).sort()).toEqual(Object.keys(flattenMessages(enMessages as Messages)).sort());
    const flat = flattenMessages(ar);
    for (const key of PHOTO_KEYS) {
      expect(flat[`media.${key}.alt`]).toBeTruthy();
      expect(flat[`media.${key}.caption`]).toBeTruthy();
    }
  });

  it("replaces existing strings only, and never with broken placeholders", () => {
    const merged = applySiteContent(ar, "ar", content({
      ar: {
        "home.title": "عنوان جديد",
        "nope.missing": "ignored",
        "common.pageOf": "الصفحة {page} من {total}",
        "bookCard.available": "متوفر: {count}",
      },
      en: { "home.title": "English only" },
    }));
    const flat = flattenMessages(merged);
    expect(flat["home.title"]).toBe("عنوان جديد");
    expect(flat["nope.missing"]).toBeUndefined();
    expect(flat["common.pageOf"]).toBe(arMessages.common.pageOf);
    expect(flat["bookCard.available"]).toBe("متوفر: {count}");
    // The defaults themselves are untouched.
    expect(arMessages.home.title).not.toBe("عنوان جديد");
  });

  it("puts photo replacements where buildPhotos reads them", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/hall.jpg";
    const messages = applySiteContent(ar, "ar", content({ ar: { "media.logo.alt": "شعار" } }, { childrenHall: url, unknown: url }));
    const photos = buildPhotos(createTranslator({ locale: "ar", messages, namespace: "media" }) as never);
    expect(photos.childrenHall.url).toBe(url);
    expect(photos.logo).toMatchObject({ url: PHOTO_URLS.logo, alt: "شعار" });
    expect(photos.shelvesDesk.caption).toBe(arMessages.media.shelvesDesk.caption);
  });

  it("flags unbalanced braces and unknown placeholders", () => {
    expect(overrideProblem("Page {page} of {pages}", "Page {page} of {pages}")).toBeNull();
    expect(overrideProblem("{pages} pages", "Page {page} of {pages}")).toBeNull();
    expect(overrideProblem("Page {page", "Page {page} of {pages}")).toBe("braces");
    expect(overrideProblem("Page {p}", "Page {page} of {pages}")).toBe("placeholder");
  });
});
