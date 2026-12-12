import type { EventItem, Paginated } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EventsCatalog } from "@/components/events/EventsCatalog";
import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";
import { PageMasthead } from "@/components/layout/PageMasthead";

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
      <PageMasthead
        locale={locale}
        tone="night"
        title={l("الفعاليات والأمسيات الثقافية", "Events & Workshops")}
        lead={l(
          "حلقات قراءة، أمسيات شعرية، عروض سينمائية للأطفال والكبار يتبعها نقاش، ودورات كتابة إبداعية — يُغلق التسجيل تلقائياً فور اكتمال المقاعد.",
          "Reading circles, poetry evenings, cinema screenings followed by discussions, and creative writing workshops — registration closes automatically at capacity.",
        )}
        photos={[phoenixMedia.cinemaNight, phoenixMedia.childrenHall]}
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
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
