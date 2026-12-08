"use client";

import type { EventItem } from "@phoenix/shared";
import { useState } from "react";

import { EventHoverCard } from "@/components/events/EventHoverCard";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { useLocalized } from "@/lib/use-localized";

export function EventsCatalog({ events }: { events: EventItem[] }) {
  const { l } = useLocalized();
  const [category, setCategory] = useState("all");

  const filtered = category === "all" ? events : events.filter((e) => e.category === category);

  return (
    <>
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
        <h2 className="font-editorial text-2xl fw-bold">{l("تصفية حسب نوع النشاط", "Filter by Activity")}</h2>
        <div className="d-flex flex-wrap gap-2">
          {[
            { id: "all", ar: "الكل", en: "All" },
            { id: "reading_circle", ar: "حلقات قراءة", en: "Reading Circles" },
            { id: "children", ar: "أنشطة أطفال", en: "Children" },
            { id: "workshop", ar: "ورش عمل", en: "Workshops" },
          ].map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={category === tab.id ? "default" : "outline"}
              onClick={() => setCategory(tab.id)}
            >
              {l(tab.ar, tab.en)}
            </Button>
          ))}
        </div>
      </div>

      {events.some((e) => e.isDemo) && (
        <div className="mt-6">
          <DemoBanner
            message={l(
              "الفعاليات الموسومة بـ «بيانات تجريبية» أمثلة لعرض نظام التسجيل وإدارة المقاعد ويمكن تعديلها من لوحة الإدارة.",
              "Events labeled 'Demo' are sample activities demonstrating live registration and automatic capacity limits.",
            )}
          />
        </div>
      )}

      <div className="mt-8 d-grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ev, idx) => (
          <EventHoverCard key={ev.id} event={ev} index={idx} />
        ))}
      </div>
    </>
  );
}
