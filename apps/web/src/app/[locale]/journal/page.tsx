import type { ArticleListItem, Paginated } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { JournalList } from "@/components/journal/JournalList";
import { apiGetOrNull } from "@/lib/api-server";
import { getPhotos } from "@/lib/photos-server";
import { PageMasthead } from "@/components/layout/PageMasthead";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/journal">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("journalTitle"),
    description: t("journalDescription"),
    openGraph: { title: t("journalTitle"), description: t("journalDescription") },
  };
}

export default async function JournalPage({ params }: PageProps<"/[locale]/journal">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "journal" });
  const photos = await getPhotos(locale);

  const res = await apiGetOrNull<Paginated<ArticleListItem>>("/articles", {
    query: { excludePodcast: "true", limit: 100 },
  });
  const articles = res?.data ?? [];

  return (
    <div>
      <PageMasthead
        tone="plain"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.readerCoffee, photos.coffeeHeadphones]}
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <JournalList articles={articles} />
      </div>
    </div>
  );
}
