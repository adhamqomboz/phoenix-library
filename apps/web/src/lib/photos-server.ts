import "server-only";

import { getTranslations } from "next-intl/server";

import { buildPhotos } from "./phoenix-media";

/** Every site photo for Server Components, with the admin's replacements and text applied. */
export async function getPhotos(locale: string) {
  return buildPhotos(await getTranslations({ locale, namespace: "media" }));
}
