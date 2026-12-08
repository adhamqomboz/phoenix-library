import type { Article, Paginated } from "@phoenix/shared";
import { ExternalLink, Headphones } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { DemoBadge, DemoBanner } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { apiGetOrNull } from "@/lib/api-server";
import { formatDate, pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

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
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const res = await apiGetOrNull<Paginated<Article>>("/articles", { query: { kind: "podcast", limit: 100 } });
  const episodes = res?.data ?? [];

  return (
    <div>
      <section className="editorial-band">
        <div className="mx-auto d-grid max-w-7xl align-items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <p className="text-xs fw-semibold tracking-widest text-gold uppercase">
              {l("أصوات من المكتبة", "Voices From the Shelves")}
            </p>
            <h1 className="font-editorial mt-3 text-4xl fw-bold text-espresso-foreground sm:text-5xl">
              {l("بودكاست مكتبة العنقاء", "Phoenix Library Podcast")}
            </h1>
            <p className="mt-4 leading-relaxed text-espresso-foreground/85">
              {l(
                "مساحة مجهزة لاحتضان تسجيلات البودكاست الثقافي داخل مكتبة العنقاء، ومشاركة حوارات الكتّاب والقراء وقصص الكتب الناجية مع المستمعين حول العالم.",
                "A dedicated home for Phoenix Library's planned in-library podcast corner — sharing writer interviews, reader voices, and book rescue stories globally.",
              )}
            </p>
          </div>
          <div className="d-grid grid-cols-2 gap-3 lg:col-span-6">
            <Photo
              src={phoenixMedia.coffeeHeadphones.url}
              alt={l(phoenixMedia.coffeeHeadphones.altAr, phoenixMedia.coffeeHeadphones.altEn)}
              className="h-64 w-100 rounded-xl border border-gold/30 object-cover sm:h-76"
              sizes="(min-width: 1024px) 25vw, 50vw"
              loading="eager"
            />
            <Photo
              src={phoenixMedia.candlelightBooks.url}
              alt={l(phoenixMedia.candlelightBooks.altAr, phoenixMedia.candlelightBooks.altEn)}
              className="h-64 w-100 rounded-xl border border-gold/30 object-cover sm:h-76"
              sizes="(min-width: 1024px) 25vw, 50vw"
              loading="eager"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {episodes.some((e) => e.isDemo) && (
          <div className="mb-6">
            <DemoBanner
              message={l(
                "الحلقات المعروضة حالياً نماذج تمهيدية جاهزة لإضافة روابط الصوت الرسمية من لوحة التحكم.",
                "Displayed episodes are demo placeholders ready for official audio links via the Admin Dashboard.",
              )}
            />
          </div>
        )}
        <div className="space-y-5">
          {episodes.map((ep, idx) => (
            <article key={ep.id} className="d-grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-12">
              <div className="h-44 sm:col-span-4 sm:h-auto">
                <Photo
                  src={ep.imageUrl || (idx % 2 === 0 ? phoenixMedia.emblemWall.url : phoenixMedia.studyTable.url)}
                  alt={l(ep.titleAr, ep.titleEn)}
                  className="h-100 w-100 object-cover"
                  sizes="(min-width: 640px) 320px, 100vw"
                />
              </div>
              <div className="p-6 sm:col-span-8">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-xs text-muted-foreground">
                  <span className="d-inline-flex align-items-center gap-1.5 fw-medium text-primary">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                    {ep.durationMinutes
                      ? l(`${ep.durationMinutes} دقيقة`, `${ep.durationMinutes} min`)
                      : l("حلقة صوتية", "Audio Episode")}{" "}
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
                    <span>{l("استمع للحلقة", "Listen to Episode")}</span>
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
