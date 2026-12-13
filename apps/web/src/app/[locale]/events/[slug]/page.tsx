import type { EventItem } from "@phoenix/shared";
import { Calendar, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { EventRegisterForm } from "@/components/events/EventRegisterForm";
import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api-server";
import { formatDate, pick } from "@/lib/localized";
import { getEventPhoto } from "@/lib/phoenix-media";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/events/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  try {
    const event = await apiGet<EventItem>(`/events/${encodeURIComponent(slug)}`);
    const title = pick(locale, event.titleAr, event.titleEn);
    const description = pick(locale, event.descriptionAr, event.descriptionEn).slice(0, 160);
    return { title, description, openGraph: { title, description } };
  } catch {
    return { title: pick(locale, "تفاصيل الفعالية", "Event Details") };
  }
}

export default async function EventDetailPage({ params }: PageProps<"/[locale]/events/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const event = await apiGet<EventItem>(`/events/${encodeURIComponent(slug)}`);
  const fallbackPhoto = getEventPhoto(await getPhotos(locale), event.category, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Link href="/events" className="text-sm fw-medium text-primary hover:underline">
        {l("← العودة إلى الفعاليات", "← Back to Events")}
      </Link>

      <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
        <Photo
          src={event.imageUrl || fallbackPhoto.url}
          alt={l(event.titleAr, event.titleEn)}
          className="h-64 w-100 object-cover sm:h-80"
          sizes="(min-width: 896px) 832px, 100vw"
          loading="eager"
        />
        <div className="p-6 sm:p-8">
          <div className="d-flex flex-wrap align-items-center gap-3 text-xs text-muted-foreground">
            <span className="d-inline-flex align-items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-primary" /> {formatDate(locale, event.eventDate)}
            </span>
            <span className="d-inline-flex align-items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-primary" /> {l(event.locationAr, event.locationEn)}
            </span>
            <span className="d-inline-flex align-items-center gap-1">
              <Users className="h-3.5 w-3.5 text-primary" /> {event.registeredCount} / {event.capacity}
            </span>
            {event.isDemo && <DemoBadge />}
          </div>

          <h1 className="font-editorial mt-3 text-3xl fw-bold">{l(event.titleAr, event.titleEn)}</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">{l(event.descriptionAr, event.descriptionEn)}</p>

          {(event.targetAudienceAr || event.targetAudienceEn) && (
            <p className="mt-4 text-sm">
              <strong className="text-foreground">{l("الفئة المستهدفة: ", "Target Audience: ")}</strong>
              <span className="text-muted-foreground">{l(event.targetAudienceAr, event.targetAudienceEn)}</span>
            </p>
          )}

          <EventRegisterForm event={event} />
        </div>
      </div>
    </div>
  );
}
