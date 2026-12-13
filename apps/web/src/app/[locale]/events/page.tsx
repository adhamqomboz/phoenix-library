import type { EventItem, Paginated } from "@phoenix/shared";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EventsCatalog } from "@/components/events/EventsCatalog";
import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { apiGetOrNull } from "@/lib/api-server";
import { getPhotos } from "@/lib/photos-server";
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
  const t = await getTranslations({ locale, namespace: "events" });
  const photos = await getPhotos(locale);

  const res = await apiGetOrNull<Paginated<EventItem>>("/events", { query: { when: "all", limit: 100 } });
  const events = res?.data ?? [];

  return (
    <div>
      <PageMasthead
        tone="night"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.cinemaNight, photos.childrenHall]}
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <EventsCatalog events={events} />
      </div>

      <MemoriesRibbon
        compact
        title={t("ribbon.title")}
        subtitle={t("ribbon.subtitle")}
      />
    </div>
  );
}
