import type { BookListItem, Category, Paginated } from "@phoenix/shared";
import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookCard } from "@/components/books/BookCard";
import { CatalogFilters } from "@/components/books/CatalogFilters";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/catalog">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("catalogTitle"),
    description: t("catalogDescription"),
    openGraph: { title: t("catalogTitle"), description: t("catalogDescription") },
  };
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[locale]/catalog">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = str("q");
  const category = str("category");
  const language = str("language");
  const rare = str("rare");
  const rescued = str("rescued");
  const sort = str("sort") || (q ? "relevance" : "newest");
  const page = Math.max(1, Number.parseInt(str("page") || "1", 10) || 1);
  const limit = 12;

  const [categories, booksRes] = await Promise.all([
    apiGetOrNull<Category[]>("/categories"),
    apiGetOrNull<Paginated<BookListItem>>("/books", {
      query: { q, category, language, rare, rescued, sort, page, limit },
    }),
  ]);

  const books = booksRes?.data ?? [];
  const total = booksRes?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const hasDemo = books.some((b) => b.isDemo);

  const pageHref = (targetPage: number) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (language) p.set("language", language);
    if (rare) p.set("rare", rare);
    if (rescued) p.set("rescued", rescued);
    if (sort && sort !== "newest") p.set("sort", sort);
    if (targetPage > 1) p.set("page", String(targetPage));
    const qs = p.toString();
    return qs ? `/catalog?${qs}` : "/catalog";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="d-grid align-items-center gap-6 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-12">
        <div className="p-7 sm:p-9 lg:col-span-7">
          <p className="text-xs fw-semibold tracking-widest text-primary uppercase">
            {l("الإعارة المجانية", "Free Community Lending")}
          </p>
          <h1 className="font-editorial mt-2 text-4xl fw-bold sm:text-5xl">
            {l("فهرس مكتبة العنقاء", "Phoenix Library Catalog")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {l(
              "ابحث بالعنوان أو اسم المؤلف أو الرقم الدولي (ISBN)، وتحقق من النسخ المادية المتاحة على رفوفنا واحجز نسختك للإعارة المجانية.",
              "Search by title, author, or ISBN, inspect physical copy availability on our shelves, and reserve books for free lending.",
            )}
          </p>
        </div>
        <div className="d-grid h-56 grid-cols-2 gap-1 lg:col-span-5 lg:h-64">
          <Photo
            src={phoenixMedia.shelvesDesk.url}
            alt={l(phoenixMedia.shelvesDesk.altAr, phoenixMedia.shelvesDesk.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
          <Photo
            src={phoenixMedia.bookShelves.url}
            alt={l(phoenixMedia.bookShelves.altAr, phoenixMedia.bookShelves.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
        </div>
      </div>

      {hasDemo && (
        <div className="mt-5">
          <DemoBanner
            message={l(
              "الكتب الموسومة بـ «بيانات تجريبية» هي أمثلة مبدئية لعرض آلية الفهرس والنسخ والحجز لحين استيراد جرد المكتبة الرسمي.",
              "Entries labeled 'Demo' are sample records demonstrating multi-copy lending until the library uploads its official inventory.",
            )}
          />
        </div>
      )}

      <CatalogFilters
        categories={categories ?? []}
        initial={{ q, category, language, rare, rescued, sort }}
      />

      <div className="mt-4 d-flex align-items-center justify-content-between text-sm text-muted-foreground">
        <span>{l(`عدد النتائج: ${total}`, `Showing ${total} books`)}</span>
      </div>

      {books.length === 0 ? (
        <div className="mt-10 rounded-lg border border-border bg-card p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 fw-medium">{l("لا توجد كتب مطابقة لبحثك.", "No books matched your filters.")}</p>
        </div>
      ) : (
        <div className="mt-6 d-grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book, idx) => (
            <BookCard key={book.id} book={book} index={idx} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-10 d-flex align-items-center justify-content-center gap-3">
          {page > 1 && (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page - 1)}>{l("السابق", "Previous")}</Link>
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            {l(`صفحة ${page} من ${totalPages}`, `Page ${page} of ${totalPages}`)}
          </span>
          {page < totalPages && (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page + 1)}>{l("التالي", "Next")}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
