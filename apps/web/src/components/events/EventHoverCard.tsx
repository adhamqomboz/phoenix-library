"use client";

import type { EventItem } from "@phoenix/shared";
import { ArrowLeft, ArrowRight, Calendar, MapPin, Sparkles, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { isEventRegistrationOpen } from "@/lib/library-rules";
import { getEventPhoto } from "@/lib/phoenix-media";
import { useLocalized } from "@/lib/use-localized";
import { usePhotos } from "@/lib/use-photos";

const KNOWN_CATEGORIES = ["reading_circle", "children", "workshop", "cinema"] as const;

export function useEventCategoryLabel() {
  const t = useTranslations("eventCard.category");
  return (category: string) =>
    t((KNOWN_CATEGORIES as readonly string[]).includes(category) ? (category as (typeof KNOWN_CATEGORIES)[number]) : "other");
}

export function EventHoverCard({ event, index }: { event: EventItem; index: number }) {
  const t = useTranslations("eventCard");
  const categoryLabel = useEventCategoryLabel();
  const { isRtl, l, date } = useLocalized();
  const [expanded, setExpanded] = useState(false);
  const Arrow = isRtl ? ArrowLeft : ArrowRight;

  const open = isEventRegistrationOpen(event);
  const pct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));
  const photo = getEventPhoto(usePhotos(), event.category, index);
  const statusLabel = open
    ? t("seatsLeft", { left: event.spotsLeft, capacity: event.capacity })
    : event.status === "cancelled"
      ? t("cancelled")
      : event.spotsLeft === 0
        ? t("full")
        : t("closed");

  return (
    <article
      data-expanded={expanded ? "true" : "false"}
      onClick={() => setExpanded((prev) => !prev)}
      className="group relative d-flex min-h-[430px] cursor-pointer flex-col justify-content-end overflow-hidden rounded-2xl border border-border bg-espresso text-espresso-foreground shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-gold/70 hover:shadow-xl focus-within:border-gold/70"
    >
      <Photo
        src={event.imageUrl || photo.url}
        alt={l(event.titleAr, event.titleEn)}
        className="absolute inset-0 h-100 w-100 object-cover object-[center_22%] transition-transform duration-700 ease-out group-hover:scale-110 group-data-[expanded=true]:scale-110"
        sizes="(min-width: 768px) 33vw, 100vw"
      />

      <div className="event-card-scrim absolute inset-0 transition-opacity duration-500 group-hover:opacity-95" />
      <div className="pointer-events-none absolute inset-0 bg-primary/0 transition-colors duration-500 group-hover:bg-primary/18 group-data-[expanded=true]:bg-primary/18" />

      <div className="absolute inset-x-4 top-4 z-10 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <span className="d-inline-flex align-items-center gap-1.5 rounded-pill border border-espresso-foreground/20 bg-espresso/75 px-3 py-1 text-[11px] fw-semibold text-gold backdrop-blur-md">
          <span>{categoryLabel(event.category)}</span>
        </span>
        <div className="d-flex align-items-center gap-1.5">
          {event.isDemo && <DemoBadge />}
          <span className="d-inline-flex align-items-center gap-1 rounded-pill border border-espresso-foreground/20 bg-espresso/75 px-2.5 py-1 text-[11px] fw-medium text-espresso-foreground backdrop-blur-md">
            <Calendar className="h-3 w-3 text-gold" aria-hidden="true" />
            <span>{date(event.eventDate)}</span>
          </span>
        </div>
      </div>

      <div className="relative z-10 p-5 sm:p-6">
        <div className="d-flex align-items-center justify-content-between gap-2 text-xs">
          <span className={open ? "fw-semibold text-gold" : "fw-semibold text-destructive-foreground"}>{statusLabel}</span>
          <span className="text-[11px] text-espresso-foreground/70 transition-opacity duration-300 group-hover:opacity-0 group-data-[expanded=true]:opacity-0">
            {t("hoverHint")}
          </span>
        </div>

        <h3 className="font-editorial mt-2 text-2xl leading-snug fw-bold text-espresso-foreground transition-colors duration-300 group-hover:text-gold">
          {l(event.titleAr, event.titleEn)}
        </h3>

        <div className="d-grid grid-rows-[0fr] opacity-0 transition-all duration-500 ease-out group-hover:mt-3 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:mt-3 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100 group-data-[expanded=true]:mt-3 group-data-[expanded=true]:grid-rows-[1fr] group-data-[expanded=true]:opacity-100">
          <div className="overflow-hidden">
            <div className="space-y-3 border-t border-espresso-foreground/20 pt-3">
              <p className="line-clamp-3 text-sm leading-relaxed text-espresso-foreground/90">
                {l(event.descriptionAr, event.descriptionEn)}
              </p>

              <div className="space-y-1.5 text-xs text-espresso-foreground/85">
                <p className="d-flex align-items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-gold" aria-hidden="true" />
                  <span className="truncate">{l(event.locationAr, event.locationEn)}</span>
                </p>
                {(event.targetAudienceAr || event.targetAudienceEn) && (
                  <p className="d-flex align-items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 flex-shrink-0 text-gold" aria-hidden="true" />
                    <span className="truncate">{l(event.targetAudienceAr, event.targetAudienceEn)}</span>
                  </p>
                )}
              </div>

              <div>
                <div className="d-flex align-items-center justify-content-between text-[11px] text-espresso-foreground/80">
                  <span className="d-inline-flex align-items-center gap-1">
                    <Users className="h-3 w-3 text-gold" aria-hidden="true" />
                    {event.registeredCount} / {event.capacity}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-100 overflow-hidden rounded-pill bg-espresso-foreground/20">
                  <div className="h-100 rounded-pill bg-gold transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                <Button asChild size="sm" className="w-100">
                  <Link href={`/events/${event.slug}`}>
                    <span>{open ? t("register") : t("view")}</span>
                    <Arrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
