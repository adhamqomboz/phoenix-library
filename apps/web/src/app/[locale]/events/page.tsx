import type { EventItem, Paginated } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EventsCatalog } from "@/components/events/EventsCatalog";
import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";
import { Photo } from "@/components/ui/Photo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/events">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("eventsTitle"),
    description: t("eventsDescription"),
    openGraph: { title: t("eventsTitle"), description: t("eventsDescription") },
  };
}

export default async function EventsListPage({ params }: PageProps<"/[locale]/events">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const res = await apiGetOrNull<Paginated<EventItem>>("/events", { query: { when: "all", limit: 100 } });
  const events = res?.data ?? [];

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 d-grid align-items-center gap-6 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-12">
          <div className="p-7 sm:p-9 lg:col-span-6">
            <p className="text-xs fw-semibold tracking-widest text-primary uppercase">
              {l("الحياة الثقافية في غزة", "Cultural Life in Gaza")}
            </p>
            <h1 className="font-editorial mt-2 text-4xl fw-bold sm:text-5xl">
              {l("الفعاليات والأمسيات الثقافية", "Events & Workshops")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {l(
                "حلقات قراءة، أمسيات شعرية، عروض سينمائية للأطفال والكبار يتبعها نقاش، ودورات كتابة إبداعية — يُغلق التسجيل تلقائياً فور اكتمال المقاعد.",
                "Reading circles, poetry evenings, cinema screenings followed by discussions, and creative writing workshops — registration closes automatically at capacity.",
              )}
            </p>
          </div>
          <div className="d-grid h-56 grid-cols-2 gap-1 lg:col-span-6 lg:h-64">
            <Photo
              src={phoenixMedia.cinemaNight.url}
              alt={l(phoenixMedia.cinemaNight.altAr, phoenixMedia.cinemaNight.altEn)}
              className="h-100 w-100 object-cover"
              sizes="(min-width: 1024px) 22vw, 50vw"
              loading="eager"
            />
            <Photo
              src={phoenixMedia.childrenHall.url}
              alt={l(phoenixMedia.childrenHall.altAr, phoenixMedia.childrenHall.altEn)}
              className="h-100 w-100 object-cover"
              sizes="(min-width: 1024px) 22vw, 50vw"
              loading="eager"
            />
          </div>
        </div>

        <EventsCatalog events={events} />
      </div>

      <MemoriesRibbon
        compact
        title={l("ذكريات من أمسيات وحلقات مكتبة العنقاء", "Moments From Our Gatherings & Screenings")}
        subtitle={l(
          "لقطات حقيقية من أمسيات السينما وحلقات القراءة وضحكات الأطفال داخل المكتبة — مرّر أو اضغط على أي صورة.",
          "Real moments from cinema nights, reading circles, and children's gatherings — hover or click any photo.",
        )}
      />
    </div>
  );
}
