"use client";

import type { ArticleListItem } from "@phoenix/shared";
import { useState } from "react";

import { DemoBadge, DemoBanner } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getJournalPhoto } from "@/lib/phoenix-media";
import { useLocalized } from "@/lib/use-localized";
import { usePhotos } from "@/lib/use-photos";

export function JournalList({ articles }: { articles: ArticleListItem[] }) {
  const { l, date } = useLocalized();
  const photos = usePhotos();
  const [kind, setKind] = useState("all");

  const filtered = kind === "all" ? articles : articles.filter((a) => a.kind === kind);

  return (
    <>
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
        <h2 className="font-editorial text-2xl fw-bold">{l("الأقسام التحريرية", "Editorial Sections")}</h2>
        <div className="d-flex flex-wrap gap-2">
          {[
            { id: "all", ar: "الكل", en: "All" },
            { id: "article", ar: "مقالات", en: "Articles" },
            { id: "review", ar: "مراجعات كتب", en: "Reviews" },
            { id: "news", ar: "أخبار المكتبة", en: "News" },
            { id: "story", ar: "قصص القراء", en: "Reader Stories" },
          ].map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={kind === tab.id ? "default" : "outline"}
              aria-pressed={kind === tab.id}
              onClick={() => setKind(tab.id)}
            >
              {l(tab.ar, tab.en)}
            </Button>
          ))}
        </div>
      </div>

      {articles.some((a) => a.isDemo) && (
        <div className="mt-6">
          <DemoBanner
            message={l(
              "المقالات الموسومة بـ «بيانات تجريبية» نماذج تحريرية قابلة للاستبدال من لوحة إدارة المحتوى.",
              "Articles marked 'Demo' are editorial samples ready to be updated from the Admin CMS.",
            )}
          />
        </div>
      )}

      <div className="mt-8 d-grid gap-6 md:grid-cols-2">
        {filtered.map((art, idx) => {
          const imageUrl = art.imageUrl || getJournalPhoto(photos, idx).url;
          return (
            <article key={art.id} className="d-flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative h-52 overflow-hidden bg-secondary">
                <Photo
                  src={imageUrl}
                  alt={l(art.titleAr, art.titleEn)}
                  className="h-100 w-100 object-cover"
                  sizes="(min-width: 768px) 50vw, 100vw"
                />
                {art.isDemo && (
                  <div className="absolute end-3 top-3">
                    <DemoBadge />
                  </div>
                )}
              </div>
              <div className="d-flex flex-1 flex-col justify-content-between p-6">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {date(art.publishedAt)} · {l(art.authorNameAr, art.authorNameEn)}
                  </p>
                  <h2 className="font-editorial mt-2 text-2xl fw-bold">{l(art.titleAr, art.titleEn)}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{l(art.excerptAr, art.excerptEn)}</p>
                </div>
                <div className="mt-5">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/journal/${art.slug}`}>{l("اقرأ المقال", "Read Article")}</Link>
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
