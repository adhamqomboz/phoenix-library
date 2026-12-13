import type { BookListItem } from "@phoenix/shared";
import { useLocale, useTranslations } from "next-intl";

import { DemoBadge } from "@/components/ui/DemoNotice";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/localized";
import { getCatalogPhoto } from "@/lib/phoenix-media";
import { usePhotos } from "@/lib/use-photos";

/** Card used on the home page and in the catalog grid. `index` picks a placeholder photo. */
export function BookCard({ book, index, description }: { book: BookListItem; index: number; description?: string }) {
  const t = useTranslations("bookCard");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const photo = getCatalogPhoto(usePhotos(), index);

  return (
    <Link href={`/catalog/${book.slug}`} className="phx-book">
      <figure className="phx-photo phx-book__cover">
        <Photo
          src={book.coverUrl || photo.url}
          alt={l(book.titleAr, book.titleEn)}
          sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 70vw"
        />
        {book.isDemo && (
          <span className="phx-book__demo">
            <DemoBadge />
          </span>
        )}
      </figure>
      <h3 className="phx-book__title">{l(book.titleAr, book.titleEn)}</h3>
      <p className="phx-book__author">{l(book.authorNameAr, book.authorNameEn)}</p>
      <span className="phx-book__category">
        {book.category ? l(book.category.nameAr, book.category.nameEn) : tCommon("general")}
      </span>
      {description && <p className="phx-book__desc">{description}</p>}
      <span className="phx-book__status">
        {book.isRare ? (
          <span className="text-status-rare">{t("referenceOnly")}</span>
        ) : book.availableCopies > 0 ? (
          <span className="text-status-available">{t("available", { count: book.availableCopies })}</span>
        ) : (
          <span className="text-status-reserved">{t("unavailable")}</span>
        )}
      </span>
    </Link>
  );
}
