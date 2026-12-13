import type {
  BookListItem,
  Category,
  EventItem,
  Paginated,
  PublicPartner,
  PublicSettings,
  PublicStats,
} from "@phoenix/shared";
import { ArrowLeft, ArrowRight, ExternalLink, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookCard } from "@/components/books/BookCard";
import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { DemoBadge } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGetOrNull } from "@/lib/api-server";
import { isEventRegistrationOpen } from "@/lib/library-rules";
import { formatDate, pick } from "@/lib/localized";
import type { PhoenixPhoto } from "@/lib/phoenix-media";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: { absolute: t("homeTitle") },
    description: t("homeDescription"),
    openGraph: { title: t("homeTitle"), description: t("homeDescription") },
  };
}

const EVENT_CATEGORIES = ["reading_circle", "children", "workshop", "cinema"];

/** Splits the headline at its first comma so each clause rises on its own line. */
function headlineLines(title: string) {
  const match = title.match(/^(.+?[،,])\s*(.+)$/);
  return match ? [match[1], match[2]] : [title];
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "home" });
  const tEvent = await getTranslations({ locale, namespace: "eventCard" });
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;
  const num = (n: number | undefined) => new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(n ?? 0);

  const [stats, categories, featuredBooksRes, upcomingEventsRes, partners, settings] = await Promise.all([
    apiGetOrNull<PublicStats>("/stats"),
    apiGetOrNull<Category[]>("/categories"),
    apiGetOrNull<Paginated<BookListItem>>("/books", { query: { featured: "true", limit: 4 } }),
    apiGetOrNull<Paginated<EventItem>>("/events", { query: { when: "upcoming", limit: 3 } }),
    apiGetOrNull<PublicPartner[]>("/partners"),
    apiGetOrNull<PublicSettings>("/settings/public"),
  ]);

  const featuredBooks = featuredBooksRes?.data ?? [];
  const upcomingEvents = upcomingEventsRes?.data ?? [];
  const donationUrl = settings?.official_donation_url?.url;
  const instagramUrl = settings?.instagram_url?.url;

  const photos = await getPhotos(locale);

  // The founding story, station by station: every fact here comes from the library's own account.
  const journey: { photo: PhoenixPhoto; mark: ReactNode; body: string; peak?: boolean }[] = [
    { photo: photos.rescueHall, mark: t("journey.rubble.mark"), body: t("journey.rubble.body") },
    {
      photo: photos.displacementCart,
      peak: true,
      mark: (
        <>
          {t("journey.displacements.count")}
          <small>{t("journey.displacements.unit")}</small>
        </>
      ),
      body: t("journey.displacements.body"),
    },
    { photo: photos.candlelightBooks, mark: t("journey.candlelight.mark"), body: t("journey.candlelight.body") },
    { photo: photos.childrenHall, mark: t("journey.shelves.mark"), body: t("journey.shelves.body") },
  ];

  const ledger = [
    { value: stats?.booksCount, label: t("stats.books") },
    { value: stats?.copiesCount, label: t("stats.copies") },
    { value: stats?.rescuedCount, label: t("stats.rescued") },
    { value: stats?.eventsCount, label: t("stats.events") },
  ];

  return (
    <div className="w-100">
      {/* Hero: the headline rises over the library's own photograph. */}
      <section className="phx-hero">
        <div className="phx-hero__photo">
          <Photo
            src={photos.childrenHall.url}
            alt={photos.childrenHall.alt}
            sizes="100vw"
            loading="eager"
            fetchPriority="high"
          />
        </div>
        <div className="phx-hero__scrim" aria-hidden="true" />
        <div className="phx-wrap phx-hero__inner">
          <h1 className="phx-display phx-hero__title">
            {headlineLines(t("title")).map((line) => (
              <span key={line} className="phx-hero__line">
                <span>{line}</span>
              </span>
            ))}
          </h1>
          <p className="phx-lead phx-hero__lead">{t("lead")}</p>
          <div className="phx-hero__actions">
            <Button asChild size="lg" className="px-7 text-base">
              <Link href="/catalog">
                <span>{t("exploreBooks")}</span>
                <Arrow className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ivory" className="px-7 text-base fw-semibold">
              <Link href="/support">{t("keepOpen")}</Link>
            </Button>
          </div>

          <ul className="phx-ledger" aria-label={t("ledgerAria")}>
            {ledger.map((item) => (
              <li key={item.label}>
                <strong>{num(item.value)}</strong>
                <span>{item.label}</span>
              </li>
            ))}
            <li className="phx-ledger__note">{t("stats.note")}</li>
          </ul>
        </div>
      </section>

      {/* The founding story, rising station by station from the rubble to the shelves. */}
      <section className="phx-section">
        <div className="phx-wrap">
          <div className="phx-head">
            <div>
              <h2 className="phx-h2">{t("story.title")}</h2>
            </div>
            <Link href="/about" className="phx-link">
              <span>{t("story.cta")}</span>
              <Arrow aria-hidden="true" />
            </Link>
          </div>

          <ol className="phx-journey">
            {journey.map((step) => (
              <li key={step.photo.key} className="phx-journey__step">
                <figure className="phx-photo">
                  <Photo src={step.photo.url} alt={step.photo.alt} sizes="(min-width: 900px) 24vw, 100vw" />
                </figure>
                <h3 className={`phx-journey__mark${step.peak ? " phx-journey__mark--peak" : ""}`}>{step.mark}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Categories as volumes on a shelf. */}
      {categories && categories.length > 0 && (
        <section className="phx-section" style={{ paddingTop: 0 }}>
          <div className="phx-wrap">
            <div className="phx-head">
              <div>
                <h2 className="phx-h2">{t("shelf.title")}</h2>
                <p className="phx-body phx-muted">{t("shelf.body")}</p>
              </div>
              <Link href="/catalog" className="phx-link">
                <span>{t("featured.all")}</span>
                <Arrow aria-hidden="true" />
              </Link>
            </div>
            <nav className="phx-shelf" aria-label={t("shelf.aria")}>
              {categories.map((cat) => (
                <Link key={cat.id} href={`/catalog?category=${encodeURIComponent(cat.slug)}`} className="phx-spine">
                  <span className="phx-spine__title">{l(cat.nameAr, cat.nameEn)}</span>
                  <span className="phx-spine__count">
                    {t("shelf.count", { count: num(cat.bookCount), n: cat.bookCount })}
                  </span>
                </Link>
              ))}
            </nav>
          </div>
        </section>
      )}

      {/* Featured books. */}
      <section className="phx-section phx-field-night">
        <div className="phx-wrap">
          <div className="phx-head">
            <div>
              <h2 className="phx-h2">{t("featured.title")}</h2>
              <p className="phx-body phx-muted">{t("featured.subtitle")}</p>
            </div>
            <Link href="/catalog" className="phx-link">
              <span>{t("featured.all")}</span>
              <Arrow aria-hidden="true" />
            </Link>
          </div>

          {featuredBooks.length === 0 ? (
            <p className="phx-muted">{t("featuredEmpty")}</p>
          ) : (
            <div className="phx-books">
              {featuredBooks.map((book, idx) => (
                <BookCard key={book.id} book={book} index={idx} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Rescued archive: a drenched burgundy exhibition. */}
      <section className="phx-section phx-field-burgundy">
        <div className="phx-wrap phx-exhibit">
          <div>
            <h2 className="phx-h2">{t("rescued.title")}</h2>
            <p className="phx-lead phx-muted" style={{ marginTop: "1.5rem" }}>
              {t("rescued.body")}
            </p>
            <div style={{ marginTop: "2.5rem" }}>
              <Button asChild size="lg" variant="ivory" className="px-7 text-base fw-semibold">
                <Link href="/archive">
                  <span>{t("rescued.cta")}</span>
                  <Arrow className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="phx-exhibit__media">
            <figure className="phx-photo">
              <Photo
                src={photos.rubbleBooks.url}
                alt={photos.rubbleBooks.alt}
                sizes="(min-width: 1024px) 40vw, 80vw"
              />
              <figcaption>{photos.rubbleBooks.caption}</figcaption>
            </figure>
            <figure className="phx-photo">
              <Photo
                src={photos.tentBooks.url}
                alt={photos.tentBooks.alt}
                sizes="(min-width: 1024px) 22vw, 45vw"
              />
            </figure>
          </div>
        </div>
      </section>

      {/* Upcoming events as an agenda. */}
      <section className="phx-section">
        <div className="phx-wrap">
          <div className="phx-head">
            <div>
              <h2 className="phx-h2">{t("events.title")}</h2>
              <p className="phx-body phx-muted">{t("events.subtitle")}</p>
            </div>
            <Link href="/events" className="phx-link">
              <span>{t("events.all")}</span>
              <Arrow aria-hidden="true" />
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="phx-muted">{t("events.none")}</p>
          ) : (
            <ul className="phx-agenda">
              {upcomingEvents.map((ev) => {
                const open = isEventRegistrationOpen(ev);
                const category = EVENT_CATEGORIES.includes(ev.category) ? ev.category : "other";
                return (
                  <li key={ev.id}>
                    <Link href={`/events/${ev.slug}`} className="phx-agenda__row">
                      <span className="phx-agenda__date">
                        <span className="phx-agenda__day">{formatDate(locale, ev.eventDate, { day: "numeric" })}</span>
                        <span className="phx-agenda__month">{formatDate(locale, ev.eventDate, { month: "long" })}</span>
                      </span>
                      <span>
                        <span className="phx-agenda__title d-block">{l(ev.titleAr, ev.titleEn)}</span>
                        <span className="phx-agenda__meta">
                          <span>{tEvent(`category.${category}`)}</span>
                          <span>
                            <MapPin aria-hidden="true" />
                            {l(ev.locationAr, ev.locationEn)}
                          </span>
                          {ev.isDemo && <DemoBadge />}
                        </span>
                      </span>
                      <span className="phx-agenda__seats" data-open={open ? "true" : "false"}>
                        <Users className="me-1 d-inline h-4 w-4" aria-hidden="true" />
                        {open
                          ? tEvent("seatsLeft", { left: num(ev.spotsLeft), capacity: num(ev.capacity) })
                          : ev.status === "cancelled"
                            ? tEvent("cancelled")
                            : ev.spotsLeft === 0
                              ? tEvent("full")
                              : tEvent("closed")}
                      </span>
                      <Arrow className="phx-agenda__go" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Living memories ribbon. */}
      <MemoriesRibbon instagramUrl={instagramUrl} />

      {/* The close: keep the doors open. */}
      <section className="phx-section phx-field-night">
        <div className="phx-wrap phx-appeal">
          <div>
            <h2 className="phx-display">{t("appeal.title")}</h2>
            <p className="phx-lead phx-muted" style={{ marginTop: "1.75rem" }}>
              {t("appeal.body")}
            </p>
            <div className="phx-appeal__actions">
              {donationUrl && (
                <Button asChild size="lg" variant="ivory" className="px-7 text-base fw-semibold">
                  <a href={donationUrl} target="_blank" rel="noopener noreferrer">
                    <span>{t("appeal.donate")}</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              )}
              <Button asChild size="lg" variant="onDark" className="px-7 text-base">
                <Link href="/support">{t("appeal.booksVolunteer")}</Link>
              </Button>
            </div>
            <ul className="phx-appeal__facts" aria-label={t("appealFacts.aria")}>
              {(["rent", "electricity", "internet", "stipends"] as const)
                .map((k) => t(`appealFacts.${k}`))
                .filter(Boolean)
                .map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
            </ul>
          </div>
          <figure className="phx-photo">
            <Photo
              src={photos.youngReaders.url}
              alt={photos.youngReaders.alt}
              sizes="(min-width: 1024px) 32vw, 100vw"
            />
          </figure>
        </div>
      </section>

      {/* Press and partners. */}
      <section className="phx-wrap phx-credits">
        <div>
          <h2 className="phx-h3">{t("media.title")}</h2>
          <p className="phx-body phx-muted" style={{ marginTop: "0.5rem" }}>
            {t("media.body")}
          </p>
          <ul className="phx-credits__names">
            {(["first", "second", "third"] as const)
              .map((k) => t(`outlets.${k}`))
              .filter(Boolean)
              .map((name) => (
                <li key={name}>{name}</li>
              ))}
          </ul>
        </div>

        {partners && partners.length > 0 && (
          <div>
            <div className="d-flex flex-wrap align-items-center gap-3">
              <h2 className="phx-h3">{t("partnersTitle")}</h2>
              {partners.some((p) => p.isDemo) && <DemoBadge />}
            </div>
            <ul className="phx-partners">
              {partners.map((p) => (
                <li key={p.id}>
                  <h3>
                    {p.websiteUrl ? (
                      <a href={p.websiteUrl} target="_blank" rel="noopener noreferrer" className="phx-link">
                        <span>{p.organizationName}</span>
                        <ExternalLink aria-hidden="true" />
                      </a>
                    ) : (
                      p.organizationName
                    )}
                  </h3>
                  <p>{l(p.descriptionAr, p.descriptionEn)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
