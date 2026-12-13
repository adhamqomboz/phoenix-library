import type { Paginated, RescuedBook } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArchiveGrid } from "@/components/archive/ArchiveGrid";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { apiGetOrNull } from "@/lib/api-server";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/archive">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("archiveTitle"),
    description: t("archiveDescription"),
    openGraph: { title: t("archiveTitle"), description: t("archiveDescription") },
  };
}

export default async function RescuedArchivePage({ params }: PageProps<"/[locale]/archive">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "archive" });
  const photos = await getPhotos(locale);

  const res = await apiGetOrNull<Paginated<RescuedBook>>("/rescued-books", { query: { limit: 100 } });
  const items = res?.data ?? [];

  return (
    <div>
      <PageMasthead
        tone="burgundy"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.rubbleBooks, photos.rescueHall]}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {items.some((i) => i.isDemo) && (
          <div className="mb-8">
            <DemoBanner message={t("demoNotice")} />
          </div>
        )}

        <ArchiveGrid items={items} />
      </section>
    </div>
  );
}
