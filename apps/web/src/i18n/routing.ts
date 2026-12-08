import { DEFAULT_LOCALE, LOCALES } from "@phoenix/shared";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  // Every URL carries its language: /ar/catalog, /en/catalog.
  localePrefix: "always",
});
