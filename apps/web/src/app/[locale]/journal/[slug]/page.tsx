import type { Article } from "@phoenix/shared";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api-server";
import { formatDate, pick } from "@/lib/localized";
import { getJournalPhoto } from "@/lib/phoenix-media";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/journal/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  try {
    const article = await apiGet<Article>(`/articles/${encodeURIComponent(slug)}`);
    const title = pick(locale, article.titleAr, article.titleEn);
    const description = pick(locale, article.excerptAr, article.excerptEn).slice(0, 160);
    return { title, description, openGraph: { title, description } };
  } catch {
    return { title: pick(locale, "مقال ثقافي", "Cultural Article") };
  }
}

export default async function JournalArticlePage({ params }: PageProps<"/[locale]/journal/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const article = await apiGet<Article>(`/articles/${encodeURIComponent(slug)}`);
  const imageUrl = article.imageUrl || getJournalPhoto(await getPhotos(locale), 0).url;

  return (
    <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Link href="/journal" className="text-sm fw-medium text-primary hover:underline">
        {l("← العودة إلى المدونة", "← Back to Journal")}
      </Link>

      <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
        <Photo
          src={imageUrl}
          alt={l(article.titleAr, article.titleEn)}
          className="h-64 w-100 object-cover sm:h-88"
          sizes="(min-width: 896px) 832px, 100vw"
          loading="eager"
        />

        <div className="p-6 sm:p-10">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-xs text-muted-foreground">
            <span>
              {l(article.authorNameAr, article.authorNameEn)} · {formatDate(locale, article.publishedAt)}
            </span>
            {article.isDemo && <DemoBadge />}
          </div>

          <h1 className="font-editorial mt-3 text-3xl fw-bold sm:text-4xl">{l(article.titleAr, article.titleEn)}</h1>

          {(article.excerptAr || article.excerptEn) && (
            <p className="mt-4 border-s-2 border-primary ps-4 text-base text-muted-foreground">
              {l(article.excerptAr, article.excerptEn)}
            </p>
          )}

          <div className="mt-6 whitespace-pre-line text-base leading-loose text-foreground/90">
            {l(article.contentAr, article.contentEn)}
          </div>
        </div>
      </div>
    </article>
  );
}
