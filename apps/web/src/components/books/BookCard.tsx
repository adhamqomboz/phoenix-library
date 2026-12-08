import type { BookListItem } from "@phoenix/shared";
import { useLocale, useTranslations } from "next-intl";

import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/localized";
import { getCatalogPhoto } from "@/lib/phoenix-media";

/** Card used on the home page and in the catalog grid. `index` picks a placeholder photo. */
export function BookCard({ book, index, description }: { book: BookListItem; index: number; description?: string }) {
  const t = useTranslations("bookCard");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const photo = getCatalogPhoto(index);

  return (
    <Link
      href={`/catalog/${book.slug}`}
      className="group d-flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary hover:shadow-md"
    >
      <div className="relative h-44 overflow-hidden bg-secondary">
        <Photo
          src={book.coverUrl || photo.url}
          alt={l(book.titleAr, book.titleEn)}
          className="h-100 w-100 object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        />
        <div className="absolute inset-x-3 top-3 d-flex align-items-center justify-content-between gap-2">
          <span className="phx-badge phx-badge-primary">
            {book.category ? l(book.category.nameAr, book.category.nameEn) : tCommon("general")}
          </span>
          {book.isDemo && <DemoBadge />}
        </div>
      </div>
      <div className="d-flex flex-1 flex-col justify-content-between p-5">
        <div>
          <h3 className="font-editorial text-xl fw-bold leading-snug group-hover:text-primary">
            {l(book.titleAr, book.titleEn)}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{l(book.authorNameAr, book.authorNameEn)}</p>
          {description && (
            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="mt-5 d-flex align-items-center justify-content-between border-t border-border pt-3 text-xs fw-medium tabular-nums">
          {book.isRare ? (
            <span className="text-status-rare">{t("referenceOnly")}</span>
          ) : book.availableCopies > 0 ? (
            <span className="text-status-available">{t("available", { count: book.availableCopies })}</span>
          ) : (
            <span className="text-status-reserved">{t("unavailable")}</span>
          )}
          <span className="text-primary">{tCommon("details")}</span>
        </div>
      </div>
    </Link>
  );
}
