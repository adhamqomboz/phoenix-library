import type { BookListItem, Category, Paginated } from "@phoenix/shared";
import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookCard } from "@/components/books/BookCard";
import { CatalogFilters } from "@/components/books/CatalogFilters";
import { DemoBanner } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { Link } from "@/i18n/navigation";
import { apiGetOrNull } from "@/lib/api-server";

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
  const t = await getTranslations({ locale, namespace: "catalog" });
  const tCommon = await getTranslations({ locale, namespace: "common" });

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
    <div>
      <PageMasthead
        tone="plain"
        title={t("title")}
        lead={t("lead")}
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {hasDemo && (
          <div className="mt-5">
            <DemoBanner message={t("demoNotice")} />
          </div>
        )}

        <CatalogFilters categories={categories ?? []} initial={{ q, category, language, rare, rescued, sort }} />

        <div className="mt-4 d-flex align-items-center justify-content-between text-sm text-muted-foreground">
          <span>{t("results", { total })}</span>
        </div>

        {books.length === 0 ? (
          <div className="mt-10 rounded-lg border border-border bg-card p-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 fw-medium">{t("empty")}</p>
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
                <Link href={pageHref(page - 1)}>{tCommon("previous")}</Link>
              </Button>
            )}
            <span className="text-sm text-muted-foreground">
              {tCommon("pageOf", { page, pages: totalPages })}
            </span>
            {page < totalPages && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page + 1)}>{tCommon("next")}</Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
