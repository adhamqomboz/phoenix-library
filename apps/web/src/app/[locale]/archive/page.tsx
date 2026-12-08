import type { Paginated, RescuedBook } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArchiveGrid } from "@/components/archive/ArchiveGrid";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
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
      <section className="editorial-band relative overflow-hidden">
        <div className="mx-auto d-grid max-w-7xl align-items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <p className="text-xs fw-semibold tracking-[0.2em] text-gold uppercase">
              {l("معرض الذاكرة الثقافية الفلسطينية", "Digital Cultural Memory Exhibition")}
            </p>
            <h1 className="font-editorial mt-3 text-4xl fw-bold text-espresso-foreground sm:text-5xl">
              {l("أرشيف الكتب المُنقذة", "Rescued Books Archive")}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-espresso-foreground/85">
              {l(
                "لكل كتاب قصة نجاة. يوثق هذا المعرض الكتب التي جرى إنقاذها وترميمها، ومصدرها وتاريخ استعادتها وقيمتها التراثية، مع الالتزام الكامل بحقوق النشر وعدم إتاحة نسخ كاملة لكتب محمية.",
                "Every book carries a story of survival. This exhibition documents rescued volumes, their origins, conservation state, and cultural significance while honoring copyright boundaries.",
              )}
            </p>
          </div>
          <div className="d-grid grid-cols-2 gap-3 lg:col-span-5">
            <Photo
              src={phoenixMedia.rubbleBooks.url}
              alt={l(phoenixMedia.rubbleBooks.altAr, phoenixMedia.rubbleBooks.altEn)}
              className="h-100 w-100 rounded-xl border border-gold/30 object-cover"
              sizes="(min-width: 1024px) 22vw, 50vw"
              loading="eager"
            />
            <div className="d-grid gap-3">
              <Photo
                src={phoenixMedia.rescueHall.url}
                alt={l(phoenixMedia.rescueHall.altAr, phoenixMedia.rescueHall.altEn)}
                className="h-32 w-100 rounded-xl border border-gold/30 object-cover object-top"
                sizes="(min-width: 1024px) 22vw, 50vw"
                loading="eager"
              />
              <Photo
                src={phoenixMedia.candlelightBooks.url}
                alt={l(phoenixMedia.candlelightBooks.altAr, phoenixMedia.candlelightBooks.altEn)}
                className="h-32 w-100 rounded-xl border border-gold/30 object-cover object-top"
                sizes="(min-width: 1024px) 22vw, 50vw"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </section>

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
