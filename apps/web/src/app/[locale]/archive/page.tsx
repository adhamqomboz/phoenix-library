import type { Paginated, RescuedBook } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArchiveGrid } from "@/components/archive/ArchiveGrid";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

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
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const res = await apiGetOrNull<Paginated<RescuedBook>>("/rescued-books", { query: { limit: 100 } });
  const items = res?.data ?? [];

  return (
    <div>
      <PageMasthead
        locale={locale}
        tone="burgundy"
        title={l("أرشيف الكتب المُنقذة", "Rescued Books Archive")}
        lead={l(
          "لكل كتاب قصة نجاة. يوثق هذا المعرض الكتب التي جرى إنقاذها وترميمها، ومصدرها وتاريخ استعادتها وقيمتها التراثية، مع الالتزام الكامل بحقوق النشر وعدم إتاحة نسخ كاملة لكتب محمية.",
          "Every book carries a story of survival. This exhibition documents rescued volumes, their origins, conservation state, and cultural significance while honoring copyright boundaries.",
        )}
        photos={[phoenixMedia.rubbleBooks, phoenixMedia.rescueHall]}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {items.some((i) => i.isDemo) && (
          <div className="mb-8">
            <DemoBanner
              message={l(
                "السجلات المعروضة حالياً نماذج توثيقية تجريبية توضح بنية الأرشيف لحين اعتماد الإدارة نشر الصور والقصص الرسمية.",
                "Current entries are clearly marked demo records demonstrating the exhibition format until official archival records are approved.",
              )}
            />
          </div>
        )}

        <ArchiveGrid items={items} />
      </section>
    </div>
  );
}
