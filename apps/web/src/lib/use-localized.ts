"use client";

import { useLocale } from "next-intl";
import { useCallback } from "react";

import { formatDate, pick } from "./localized";

/** Client-side helpers for bilingual content: l(titleAr, titleEn), date(iso). */
export function useLocalized() {
  const locale = useLocale();
  const l = useCallback((ar: string | null | undefined, en: string | null | undefined) => pick(locale, ar, en), [locale]);
  const date = useCallback(
    (iso: string | Date | null | undefined, options?: Intl.DateTimeFormatOptions) => formatDate(locale, iso, options),
    [locale],
  );
  return { locale, isRtl: locale === "ar", l, date };
}
