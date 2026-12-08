"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Photo } from "@/components/ui/Photo";
import { useTranslations } from "next-intl";

import { useLocalized } from "@/lib/use-localized";
import {
  allLibraryMemories,
  libraryMemoriesRowOne,
  libraryMemoriesRowTwo,
  type LibraryMemory,
} from "@/lib/phoenix-media";

interface MemoriesRibbonProps {
  instagramUrl?: string;
  compact?: boolean;
  /** Override the default heading and subtitle (already translated). */
  title?: string;
  subtitle?: string;
}

function frameSizeClass(aspect: LibraryMemory["aspect"], compact: boolean) {
  if (compact) {
    if (aspect === "landscape") return "h-52 w-72 sm:h-56 sm:w-80";
    if (aspect === "portrait") return "h-52 w-44 sm:h-56 sm:w-48";
    return "h-52 w-52 sm:h-56 sm:w-56";
  }
  if (aspect === "landscape") return "h-60 w-80 sm:h-68 sm:w-96";
  if (aspect === "portrait") return "h-60 w-48 sm:h-68 sm:w-56";
  return "h-60 w-60 sm:h-68 sm:w-68";
}

function MemoryTile({
  item,
  compact,
  onSelect,
}: {
  item: LibraryMemory;
  compact: boolean;
  onSelect: (m: LibraryMemory) => void;
}) {
  const { isRtl, l } = useLocalized();
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      dir={isRtl ? "rtl" : "ltr"}
      className={`group relative flex-shrink-0 overflow-hidden rounded-2xl border border-gold/20 bg-espresso text-start shadow-md transition-all duration-500 hover:-translate-y-2 hover:scale-[1.03] hover:border-gold/80 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${frameSizeClass(item.aspect, compact)}`}
    >
      <Photo
        src={item.photo.url}
        alt={l(item.photo.altAr, item.photo.altEn)}
        className="h-100 w-100 object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        sizes="320px"
      />
      <div className="event-card-scrim absolute inset-0 opacity-70 transition-opacity duration-500 group-hover:opacity-95" />
      <div className="absolute inset-x-3 top-3 d-flex align-items-center justify-content-between gap-2">
        <span className="rounded-pill border border-espresso-foreground/20 bg-espresso/75 px-2.5 py-0.5 text-[11px] fw-semibold text-gold backdrop-blur-md">
          {l(item.chapterAr, item.chapterEn)}
        </span>
      </div>
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="font-editorial text-base leading-snug fw-bold text-espresso-foreground transition-colors duration-300 group-hover:text-gold sm:text-lg">
          {l(item.photo.captionAr, item.photo.captionEn)}
        </p>
        <div className="d-grid grid-rows-[0fr] opacity-0 transition-all duration-400 ease-out group-hover:mt-1.5 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-visible:mt-1.5 group-focus-visible:grid-rows-[1fr] group-focus-visible:opacity-100">
          <p className="overflow-hidden line-clamp-2 text-xs leading-relaxed text-espresso-foreground/88">
            {l(item.storyAr, item.storyEn)}
          </p>
        </div>
      </div>
    </button>
  );
}

export function MemoriesRibbon({
  instagramUrl = "https://www.instagram.com/phoenix_library1/",
  compact = false,
  title,
  subtitle,
}: MemoriesRibbonProps) {
  const t = useTranslations("memories");
  const { l } = useLocalized();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const openMemory = (item: LibraryMemory) => {
    const idx = allLibraryMemories.findIndex((m) => m.id === item.id);
    setActiveIndex(idx >= 0 ? idx : 0);
  };

  const activeMemory = activeIndex !== null ? allLibraryMemories[activeIndex] : undefined;

  const step = (delta: number) => {
    setActiveIndex((prev) => {
      if (prev === null) return 0;
      return (prev + delta + allLibraryMemories.length) % allLibraryMemories.length;
    });
  };

  return (
    <section className="editorial-band relative w-100 overflow-hidden border-y border-gold/20 py-16 sm:py-20">
      <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
          <div className="max-w-2xl">
            <p className="d-inline-flex align-items-center gap-2 text-xs fw-semibold tracking-[0.16em] text-gold uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("eyebrow")}</span>
            </p>
            <h2 className="font-editorial mt-2 text-3xl fw-bold text-espresso-foreground sm:text-4xl">
              {title ?? t("title")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-espresso-foreground/78">
              {subtitle ?? t("subtitle")}
            </p>
          </div>
          <Button
            asChild
            size="sm"
            variant="onDark"
          >
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
              <span>@phoenix_library1</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>

      {/* Continuous Dual-Row Photo Ribbon */}
      <div className="mt-10 space-y-5">
        <div className="memories-row memories-edge-mask overflow-hidden py-2" dir="ltr">
          <div className="memories-track gap-4 sm:gap-5">
            {[...libraryMemoriesRowOne, ...libraryMemoriesRowOne].map((item, idx) => (
              <MemoryTile key={`r1-${item.id}-${idx}`} item={item} compact={compact} onSelect={openMemory} />
            ))}
          </div>
        </div>

        {!compact && (
          <div className="memories-row memories-edge-mask overflow-hidden py-2" dir="ltr">
            <div className="memories-track-reverse gap-4 sm:gap-5">
              {[...libraryMemoriesRowTwo, ...libraryMemoriesRowTwo].map((item, idx) => (
                <MemoryTile key={`r2-${item.id}-${idx}`} item={item} compact={false} onSelect={openMemory} />
              ))}
            </div>
          </div>
        )}
      </div>

      <Dialog open={activeIndex !== null} onOpenChange={(open) => !open && setActiveIndex(null)}>
        <DialogContent className="max-w-3xl overflow-hidden border-gold/30 bg-espresso p-0 text-espresso-foreground">
          {activeMemory && (
            <div>
              <div className="relative max-h-[64vh] overflow-hidden bg-espresso">
      <Photo
                  src={activeMemory.photo.url}
                  alt={l(activeMemory.photo.altAr, activeMemory.photo.altEn)}
                  className="max-h-[64vh] w-100 object-contain"
                  sizes="(min-width: 768px) 768px, 100vw"
                  loading="eager"
                />
              </div>
              <div className="p-6">
                <DialogHeader className="text-start">
                  <p className="text-xs fw-semibold tracking-wider text-gold uppercase">
                    {l(activeMemory.chapterAr, activeMemory.chapterEn)} · {(activeIndex ?? 0) + 1} / {allLibraryMemories.length}
                  </p>
                  <DialogTitle className="font-editorial text-2xl fw-bold text-espresso-foreground">
                    {l(activeMemory.photo.captionAr, activeMemory.photo.captionEn)}
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-relaxed text-espresso-foreground/82">
                    {l(activeMemory.storyAr, activeMemory.storyEn)}
                  </DialogDescription>
                </DialogHeader>
                <div className="mt-5 d-flex align-items-center justify-content-between gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="onDark"
                    onClick={() => step(-1)}
                  >
                    <ChevronRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden="true" />
                    <span>{t("previous")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="onDark"
                    onClick={() => step(1)}
                  >
                    <span>{t("next")}</span>
                    <ChevronLeft className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}