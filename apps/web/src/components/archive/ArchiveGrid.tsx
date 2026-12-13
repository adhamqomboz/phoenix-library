"use client";

import type { RescuedBook } from "@phoenix/shared";
import { Calendar, MapPin, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { DemoBadge } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Photo } from "@/components/ui/Photo";
import { getRescuedPhoto } from "@/lib/phoenix-media";
import { useLocalized } from "@/lib/use-localized";
import { usePhotos } from "@/lib/use-photos";

export function ArchiveGrid({ items }: { items: RescuedBook[] }) {
  const { l, date } = useLocalized();
  const photos = usePhotos();
  const [selected, setSelected] = useState<{ item: RescuedBook; imageUrl: string } | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
        {l("لا توجد سجلات منشورة في أرشيف الكتب المُنقذة حالياً.", "No rescued book records published yet.")}
      </div>
    );
  }

  return (
    <>
      <div className="d-grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => {
          const photoUrl = item.imageUrl || getRescuedPhoto(photos, idx).url;
          return (
            <article key={item.id} className="d-flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative h-52 overflow-hidden bg-secondary">
                <Photo
                  src={photoUrl}
                  alt={l(item.titleAr, item.titleEn)}
                  className="h-100 w-100 object-cover object-top"
                  sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                />
                {item.isDemo && (
                  <div className="absolute end-3 top-3">
                    <DemoBadge />
                  </div>
                )}
              </div>
              <div className="d-flex flex-1 flex-col justify-content-between p-6">
                <div>
                  <span className="d-inline-flex align-items-center gap-1 text-xs fw-medium text-primary">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {date(item.rescuedDate)}
                  </span>
                  <h2 className="font-editorial mt-2 text-xl fw-bold">{l(item.titleAr, item.titleEn)}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{l(item.authorAr, item.authorEn)}</p>
                  <p className="mt-3 d-inline-flex align-items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{l(item.originLocationAr, item.originLocationEn)}</span>
                  </p>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground/85">
                    {l(item.rescueStoryAr, item.rescueStoryEn)}
                  </p>
                </div>
                <div className="mt-5 d-flex align-items-center justify-content-between border-t border-border pt-4">
                  <span className="text-xs text-muted-foreground">{l("حالة النسخة موثقة", "Condition documented")}</span>
                  <Button size="sm" variant="outline" onClick={() => setSelected({ item, imageUrl: photoUrl })}>
                    {l("اقرأ قصة النجاة", "Read Story")}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="font-editorial text-2xl">
                  {l(selected.item.titleAr, selected.item.titleEn)}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 text-sm leading-relaxed">
                <Photo
                  src={selected.imageUrl}
                  alt={l(selected.item.titleAr, selected.item.titleEn)}
                  className="h-52 w-100 rounded-lg object-cover"
                  sizes="(min-width: 768px) 672px, 100vw"
                  loading="eager"
                />
                <p className="text-muted-foreground">
                  {l(selected.item.authorAr, selected.item.authorEn)} · {date(selected.item.rescuedDate)}
                </p>
                <div className="d-grid gap-3 rounded-lg bg-secondary/70 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs fw-semibold text-primary">{l("مصدر الإنقاذ", "Provenance / Origin")}</p>
                    <p className="mt-1">{l(selected.item.originLocationAr, selected.item.originLocationEn)}</p>
                  </div>
                  <div>
                    <p className="text-xs fw-semibold text-primary">
                      {l("الحالة الفيزيائية والترميم", "Conservation State")}
                    </p>
                    <p className="mt-1">{l(selected.item.conditionAr, selected.item.conditionEn)}</p>
                  </div>
                </div>
                <div>
                  <h3 className="fw-semibold text-foreground">{l("قصة الإنقاذ", "Rescue Story")}</h3>
                  <p className="mt-1 text-muted-foreground">
                    {l(selected.item.rescueStoryAr, selected.item.rescueStoryEn)}
                  </p>
                </div>
                <div>
                  <h3 className="fw-semibold text-foreground">
                    {l("القيمة الثقافية والتاريخية", "Cultural Significance")}
                  </h3>
                  <p className="mt-1 text-muted-foreground">
                    {l(selected.item.culturalSignificanceAr, selected.item.culturalSignificanceEn)}
                  </p>
                </div>
                <div className="d-flex items-center gap-2 rounded-lg border border-border p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 flex-shrink-0 text-olive" aria-hidden="true" />
                  <span>
                    {l(
                      "نحترم حقوق النشر والملكية الفكرية: يعرض الأرشيف القصة التوثيقية دون نشر نسخ PDF مخالفة.",
                      "Copyright respected: this exhibition documents provenance without distributing unauthorized PDFs.",
                    )}
                  </span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
