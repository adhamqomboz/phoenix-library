"use client";

import type { Category } from "@phoenix/shared";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocalized } from "@/lib/use-localized";

interface CatalogFiltersProps {
  categories: Category[];
  initial: {
    q: string;
    category: string;
    language: string;
    rare: string;
    rescued: string;
    sort: string;
  };
}

export function CatalogFilters({ categories, initial }: CatalogFiltersProps) {
  const { l } = useLocalized();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(initial.q);

  const pushParams = (overrides: Record<string, string>) => {
    const next = { ...initial, q, ...overrides };
    const sp = new URLSearchParams();
    if (next.q.trim()) sp.set("q", next.q.trim());
    if (next.category) sp.set("category", next.category);
    if (next.language) sp.set("language", next.language);
    if (next.rare) sp.set("rare", next.rare);
    if (next.rescued) sp.set("rescued", next.rescued);
    if (next.sort && next.sort !== "newest") sp.set("sort", next.sort);
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    pushParams({});
  };

  const hasFilters = Boolean(
    initial.q || initial.category || initial.language || initial.rare || initial.rescued || initial.sort !== "newest",
  );

  return (
    <div className="mt-7 space-y-3 rounded-lg border border-border bg-card p-4">
      <form onSubmit={handleSubmit} className="d-grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={l("ابحث بعنوان الكتاب أو المؤلف أو ISBN...", "Search title, author, or ISBN...")}
            className="ps-9"
            aria-label={l("البحث في الفهرس", "Search catalog")}
          />
        </div>

        <select
          value={initial.category}
          onChange={(e) => pushParams({ category: e.target.value })}
          aria-label={l("التصنيف", "Category")}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-3"
        >
          <option value="">{l("جميع التصنيفات", "All Categories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {l(c.nameAr, c.nameEn)}
            </option>
          ))}
        </select>

        <select
          value={initial.language}
          onChange={(e) => pushParams({ language: e.target.value })}
          aria-label={l("اللغة", "Language")}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2"
        >
          <option value="">{l("كل اللغات", "All Languages")}</option>
          <option value="ar">{l("العربية", "Arabic")}</option>
          <option value="en">{l("الإنجليزية", "English")}</option>
          <option value="bilingual">{l("ثنائي اللغة", "Bilingual")}</option>
        </select>

        <select
          value={initial.rare}
          onChange={(e) => pushParams({ rare: e.target.value })}
          aria-label={l("الكتب النادرة", "Rare status")}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm md:col-span-2"
        >
          <option value="">{l("كل الأنواع", "All Collections")}</option>
          <option value="false">{l("متاح للإعارة", "Lending Collection")}</option>
          <option value="true">{l("كتب نادرة (مطالعة فقط)", "Rare Reference")}</option>
        </select>

        <Button type="submit" size="sm" className="md:col-span-1">
          {l("بحث", "Go")}
        </Button>
      </form>

      <div className="d-flex flex-wrap items-center justify-content-between gap-2 text-xs text-muted-foreground">
        <div className="d-flex flex-wrap items-center gap-3">
          <label className="d-inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={initial.rescued === "true"}
              onChange={(e) => pushParams({ rescued: e.target.checked ? "true" : "" })}
            />
            <span>{l("الكتب المُنقذة فقط", "Rescued books only")}</span>
          </label>

          <select
            value={initial.sort}
            onChange={(e) => pushParams({ sort: e.target.value })}
            aria-label={l("الترتيب", "Sort")}
            className="h-7 rounded border border-input bg-background px-2 text-xs"
          >
            <option value="newest">{l("الأحدث", "Newest")}</option>
            <option value="title_ar">{l("العنوان (عربي)", "Title (Arabic)")}</option>
            <option value="title_en">{l("العنوان (إنجليزي)", "Title (English)")}</option>
            <option value="year">{l("سنة النشر", "Publication Year")}</option>
          </select>
        </div>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              router.push(pathname);
            }}
          >
            {l("إعادة ضبط الفلاتر", "Reset Filters")}
          </Button>
        )}
      </div>
    </div>
  );
}
