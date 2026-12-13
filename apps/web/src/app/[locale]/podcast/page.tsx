import type { Article, Paginated } from "@phoenix/shared";
import { ExternalLink, Headphones } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { DemoBadge, DemoBanner } from "@/components/ui/DemoNotice";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { Photo } from "@/components/ui/Photo";
import { apiGetOrNull } from "@/lib/api-server";
import { formatDate, pick } from "@/lib/localized";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/podcast">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("podcastTitle"),
    description: t("podcastDescription"),
    openGraph: { title: t("podcastTitle"), description: t("podcastDescription") },
  };
}

export default async function PodcastPage({ params }: PageProps<"/[locale]/podcast">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "podcast" });
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const photos = await getPhotos(locale);

  const res = await apiGetOrNull<Paginated<Article>>("/articles", { query: { kind: "podcast", limit: 100 } });
  const episodes = res?.data ?? [];

  return (
    <div>
      <PageMasthead
        tone="night"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.coffeeHeadphones, photos.candlelightBooks]}
      />

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {episodes.some((e) => e.isDemo) && (
          <div className="mb-6">
            <DemoBanner message={t("demoNotice")} />
          </div>
        )}
        <div className="space-y-5">
          {episodes.map((ep, idx) => (
            <article
              key={ep.id}
              className="d-grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-12"
            >
              <div className="h-44 sm:col-span-4 sm:h-auto">
                <Photo
                  src={ep.imageUrl || (idx % 2 === 0 ? photos.emblemWall.url : photos.studyTable.url)}
                  alt={l(ep.titleAr, ep.titleEn)}
                  className="h-100 w-100 object-cover"
                  sizes="(min-width: 640px) 320px, 100vw"
                />
              </div>
              <div className="p-6 sm:col-span-8">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-xs text-muted-foreground">
                  <span className="d-inline-flex align-items-center gap-1.5 fw-medium text-primary">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                    {ep.durationMinutes ? t("minutes", { minutes: ep.durationMinutes }) : t("audioEpisode")}{" "}
                    · {formatDate(locale, ep.publishedAt)}
                  </span>
                  {ep.isDemo && <DemoBadge />}
                </div>
                <h2 className="font-editorial mt-2 text-2xl fw-bold">{l(ep.titleAr, ep.titleEn)}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{l(ep.excerptAr, ep.excerptEn)}</p>
                {ep.audioUrl && (
                  <a
                    href={ep.audioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 d-inline-flex align-items-center gap-1.5 text-sm fw-medium text-primary hover:underline"
                  >
                    <span>{t("listen")}</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
