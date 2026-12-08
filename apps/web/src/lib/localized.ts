import type { Locale } from "@phoenix/shared";

// Content from the database and the photo library carries both languages side by
// side (titleAr / titleEn). UI strings live in src/messages instead.

/** Picks the field for the current language, falling back to the other one when empty. */
export function pick(locale: Locale | string, ar: string | null | undefined, en: string | null | undefined): string {
  const [first, second] = locale === "en" ? [en, ar] : [ar, en];
  return first || second || "";
}

export const dirOf = (locale: string) => (locale === "ar" ? "rtl" : "ltr");

/** "12 Dec 2026" / "١٢ ديسمبر ٢٠٢٦" in the library's time zone, so server and browser agree. */
export function formatDate(
  locale: string,
  iso: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" },
) {
  if (!iso) return "—";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { timeZone: "Asia/Gaza", ...options }).format(
    date,
  );
}
