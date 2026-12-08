import type { ArticleListItem, Paginated } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { JournalList } from "@/components/journal/JournalList";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";
import { Photo } from "@/components/ui/Photo";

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
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const res = await apiGetOrNull<Paginated<ArticleListItem>>("/articles", {
    query: { excludePodcast: "true", limit: 100 },
  });
  const articles = res?.data ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 d-grid align-items-center gap-6 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-12">
        <div className="p-7 sm:p-9 lg:col-span-7">
          <p className="text-xs fw-semibold tracking-widest text-primary uppercase">
            {l("قراءات ومراجعات", "Essays & Book Reviews")}
          </p>
          <h1 className="font-editorial mt-2 text-4xl fw-bold sm:text-5xl">
            {l("المدونة والمحتوى الثقافي", "Cultural Journal & Reviews")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {l(
              "مقالات أدبية، مراجعات كتب من رفوف المكتبة، أخبار مكتبة العنقاء، وقصص القرّاء في غزة.",
              "Literary essays, reviews from our shelves, library updates, and reader reflections from Gaza.",
            )}
          </p>
        </div>
        <div className="d-grid h-56 grid-cols-2 gap-1 lg:col-span-5 lg:h-64">
          <Photo
            src={phoenixMedia.readerCoffee.url}
            alt={l(phoenixMedia.readerCoffee.altAr, phoenixMedia.readerCoffee.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
          <Photo
            src={phoenixMedia.coffeeHeadphones.url}
            alt={l(phoenixMedia.coffeeHeadphones.altAr, phoenixMedia.coffeeHeadphones.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
        </div>
      </div>

      <JournalList articles={articles} />
    </div>
  );
}
