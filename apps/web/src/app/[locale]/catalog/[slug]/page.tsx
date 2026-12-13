import type { BookDetail } from "@phoenix/shared";
import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { BookDetailClient } from "@/components/books/BookDetailClient";
import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/catalog/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  try {
    const book = await apiGet<BookDetail>(`/books/${encodeURIComponent(slug)}`);
    const title = pick(locale, book.titleAr, book.titleEn);
    const description = pick(locale, book.descriptionAr, book.descriptionEn).slice(0, 160);
    return { title, description, openGraph: { title, description } };
  } catch {
    return { title: pick(locale, "تفاصيل الكتاب", "Book Details") };
  }
}

export default async function BookDetailsPage({ params }: PageProps<"/[locale]/catalog/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const photos = await getPhotos(locale);

  const book = await apiGet<BookDetail>(`/books/${encodeURIComponent(slug)}`);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Link href="/catalog" className="text-sm fw-medium text-primary hover:underline">
        {l("← العودة إلى فهرس الكتب", "← Back to Catalog")}
      </Link>

      <div className="mt-6 rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="d-grid gap-6 md:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-border bg-secondary md:col-span-4">
            <Photo
              src={book.coverUrl || (book.isRescued ? photos.candlelightBooks.url : photos.shelvesDesk.url)}
              alt={l(book.titleAr, book.titleEn)}
              className="h-64 w-100 object-cover md:h-full"
              sizes="(min-width: 768px) 33vw, 100vw"
              loading="eager"
            />
          </div>
          <div className="md:col-span-8">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span className="text-xs fw-semibold text-primary">
                {book.category ? l(book.category.nameAr, book.category.nameEn) : l("عام", "General")}
              </span>
              {book.isDemo && <DemoBadge />}
            </div>
            <h1 className="font-editorial mt-2 text-3xl fw-bold sm:text-4xl">{l(book.titleAr, book.titleEn)}</h1>
            <p className="mt-1 text-base text-muted-foreground">{l(book.authorNameAr, book.authorNameEn)}</p>
            <p className="mt-5 leading-relaxed text-foreground/90">{l(book.descriptionAr, book.descriptionEn)}</p>
          </div>
        </div>

        <dl className="mt-6 d-grid grid-cols-2 gap-4 border-y border-border py-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">{l("اللغة", "Language")}</dt>
            <dd className="mt-0.5 fw-medium">
              {book.language === "ar"
                ? l("العربية", "Arabic")
                : book.language === "en"
                  ? l("الإنجليزية", "English")
                  : l("ثنائي اللغة", "Bilingual")}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{l("سنة النشر", "Publication Year")}</dt>
            <dd className="mt-0.5 fw-medium">{book.publicationYear ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">ISBN</dt>
            <dd className="mt-0.5 fw-medium">{book.isbn || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{l("النسخ المتاحة", "Available Copies")}</dt>
            <dd className="mt-0.5 fw-medium">
              {book.isRare ? l("للمطالعة فقط", "Reference Only") : `${book.availableCopies} / ${book.totalCopies}`}
            </dd>
          </div>
        </dl>

        {book.isRescued && (book.rescueStoryAr || book.rescueStoryEn) && (
          <div className="mt-6 rounded-lg border border-gold/50 bg-secondary/70 p-5">
            <div className="d-flex align-items-center gap-2 text-xs fw-semibold text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{l("قصة إنقاذ هذا الكتاب", "Rescue Story")}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{l(book.rescueStoryAr, book.rescueStoryEn)}</p>
          </div>
        )}

        <BookDetailClient book={book} />
      </div>
    </div>
  );
}
