import { useTranslations } from "next-intl";

import { buildPhotos } from "./phoenix-media";

/**
 * Every site photo, with the admin's replacements and text applied. Works in Client Components and
 * in non-async Server Components (like useTranslations itself); async ones use getPhotos instead.
 */
export function usePhotos() {
  return buildPhotos(useTranslations("media"));
}
