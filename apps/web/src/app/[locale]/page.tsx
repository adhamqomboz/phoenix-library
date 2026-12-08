import type {
  BookListItem,
  Category,
  EventItem,
  Paginated,
  PublicPartner,
  PublicSettings,
  PublicStats,
} from "@phoenix/shared";
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, HeartHandshake, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookCard } from "@/components/books/BookCard";
import { EventHoverCard } from "@/components/events/EventHoverCard";
import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { DemoBadge } from "@/components/ui/DemoNotice";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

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

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "home" });
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;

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

  const storyPhotos = [
    phoenixMedia.rescueHall,
    phoenixMedia.displacementCart,
    phoenixMedia.emblemWall,
    phoenixMedia.readerCoffee,
  ];

  return (
    <div className="w-100">
      {/* Expressive Full-Bleed Hero Using Authentic Phoenix Library Photography */}
      <section className="relative d-flex min-h-[calc(100svh-4.5rem)] w-100 align-items-end overflow-hidden">
        <Photo
          src={phoenixMedia.childrenHall.url}
          alt={l(phoenixMedia.childrenHall.altAr, phoenixMedia.childrenHall.altEn)}
          className="absolute inset-0 h-100 w-100 object-cover object-center"
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
        />
        <div className="hero-scrim absolute inset-0" />
        <div className="relative mx-auto w-100 max-w-screen-2xl px-4 pt-28 pb-14 sm:px-6 sm:pb-20 lg:px-10">
          <p className="text-xs fw-semibold tracking-[0.18em] text-gold uppercase">{t("eyebrow")}</p>
          <h1 className="font-editorial mt-3 max-w-3xl text-5xl leading-[1.12] fw-bold text-espresso-foreground sm:text-6xl lg:text-7xl">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-espresso-foreground/92 sm:text-xl">{t("lead")}</p>
          <div className="mt-8 d-flex flex-wrap gap-3">
            <Button asChild size="lg" className="px-7 text-base">
              <Link href="/catalog">
                <span>{t("exploreBooks")}</span>
                <Arrow className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ivory"
              className="border border-gold/50 px-7 text-base fw-semibold"
            >
              <Link href="/support">{t("keepOpen")}</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Crisp Paper Live Statistics Strip */}
      <section className="w-100 border-b border-border bg-card">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-10">
          <div className="d-grid grid-cols-2 gap-6 divide-border tabular-nums md:grid-cols-4 md:divide-x md:rtl:divide-x-reverse">
            <div className="md:px-5 first:md:ps-0">
              <p className="font-editorial text-4xl fw-bold text-primary">{stats?.booksCount ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("stats.books")}</p>
            </div>
            <div className="md:px-5">
              <p className="font-editorial text-4xl fw-bold text-olive">{stats?.copiesCount ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("stats.copies")}</p>
            </div>
            <div className="md:px-5">
              <p className="font-editorial text-4xl fw-bold text-primary">{stats?.rescuedCount ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("stats.rescued")}</p>
            </div>
            <div className="md:px-5">
              <p className="font-editorial text-4xl fw-bold text-olive">{stats?.eventsCount ?? 0}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("stats.events")}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">{t("stats.note")}</p>
        </div>
      </section>

      {/* Real Photo Story Spread */}
      <section className="w-100 py-18">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="d-grid align-items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2 className="font-editorial text-3xl fw-bold sm:text-5xl">{t("story.title")}</h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">{t("story.body")}</p>
            </div>
            <div className="d-flex lg:col-span-5 lg:justify-end">
              <Button asChild variant="outline" size="lg">
                <Link href="/about">
                  <span>{t("story.cta")}</span>
                  <Arrow className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="mt-10 d-grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {storyPhotos.map((photo) => (
              <figure key={photo.url} className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-card">
                <Photo
                  src={photo.url}
                  alt={l(photo.altAr, photo.altEn)}
                  className="h-100 w-100 object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                />
                <figcaption className="photo-scrim absolute inset-x-0 bottom-0 p-4 pt-14 text-sm fw-medium text-espresso-foreground">
                  {l(photo.captionAr, photo.captionEn)}
                </figcaption>
              </figure>
            ))}
          </div>

          {/* Categories Strip */}
          <div className="mt-12 d-grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(categories ?? []).slice(0, 4).map((cat) => (
              <Link
                key={cat.id}
                href={`/catalog?category=${encodeURIComponent(cat.slug)}`}
                className="group rounded-xl border border-border bg-card p-5 transition-all hover:border-primary hover:shadow-sm"
              >
                <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
                <h3 className="font-editorial mt-3 text-lg fw-bold group-hover:text-primary">
                  {l(cat.nameAr, cat.nameEn)}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {l(cat.descriptionAr, cat.descriptionEn)}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Books With Real Library Shelf Visuals */}
      <section className="editorial-band-muted w-100 border-y border-border py-18">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
            <div>
              <h2 className="font-editorial text-3xl fw-bold sm:text-4xl">{t("featured.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("featured.subtitle")}</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/catalog">{t("featured.all")}</Link>
            </Button>
          </div>

          {featuredBooks.length === 0 ? (
            <p className="mt-8 rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              {l("لا توجد كتب مختارة حالياً في الفهرس.", "No featured titles in the catalog yet.")}
            </p>
          ) : (
            <div className="mt-8 d-grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredBooks.map((book, idx) => (
                <BookCard key={book.id} book={book} index={idx} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Rescued Books Documentary Exhibition Band */}
      <section className="editorial-band w-100 py-18">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="d-grid align-items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="d-inline-flex align-items-center gap-2 text-xs fw-semibold tracking-wider text-gold uppercase">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t("rescued.eyebrow")}</span>
              </div>
              <h2 className="font-editorial mt-3 text-3xl fw-bold text-espresso-foreground sm:text-5xl">
                {t("rescued.title")}
              </h2>
              <p className="mt-4 leading-relaxed text-espresso-foreground/82">{t("rescued.body")}</p>
              <div className="mt-7">
                <Button asChild size="lg">
                  <Link href="/archive">
                    <span>{t("rescued.cta")}</span>
                    <Arrow className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="d-grid grid-cols-2 gap-4 lg:col-span-7">
              <figure className="relative aspect-[4/5] overflow-hidden rounded-xl border border-gold/25">
                <Photo
                  src={phoenixMedia.rubbleBooks.url}
                  alt={l(phoenixMedia.rubbleBooks.altAr, phoenixMedia.rubbleBooks.altEn)}
                  className="h-100 w-100 object-cover"
                  sizes="(min-width: 1024px) 30vw, 50vw"
                />
                <figcaption className="photo-scrim absolute inset-x-0 bottom-0 p-3 pt-10 text-xs text-espresso-foreground">
                  {l(phoenixMedia.rubbleBooks.captionAr, phoenixMedia.rubbleBooks.captionEn)}
                </figcaption>
              </figure>
              <div className="d-grid gap-4">
                <figure className="relative aspect-[4/3] overflow-hidden rounded-xl border border-gold/25">
                  <Photo
                    src={phoenixMedia.candlelightBooks.url}
                    alt={l(phoenixMedia.candlelightBooks.altAr, phoenixMedia.candlelightBooks.altEn)}
                    className="h-100 w-100 object-cover"
                    sizes="(min-width: 1024px) 30vw, 50vw"
                  />
                  <figcaption className="photo-scrim absolute inset-x-0 bottom-0 p-3 pt-8 text-xs text-espresso-foreground">
                    {l(phoenixMedia.candlelightBooks.captionAr, phoenixMedia.candlelightBooks.captionEn)}
                  </figcaption>
                </figure>
                <figure className="relative aspect-[4/3] overflow-hidden rounded-xl border border-gold/25">
                  <Photo
                    src={phoenixMedia.tentBooks.url}
                    alt={l(phoenixMedia.tentBooks.altAr, phoenixMedia.tentBooks.altEn)}
                    className="h-100 w-100 object-cover"
                    sizes="(min-width: 1024px) 30vw, 50vw"
                  />
                  <figcaption className="photo-scrim absolute inset-x-0 bottom-0 p-3 pt-8 text-xs text-espresso-foreground">
                    {l(phoenixMedia.tentBooks.captionAr, phoenixMedia.tentBooks.captionEn)}
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="w-100 py-18">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
            <div>
              <h2 className="font-editorial text-3xl fw-bold sm:text-4xl">{t("events.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("events.subtitle")}</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/events">{t("events.all")}</Link>
            </Button>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="mt-8 rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              {t("events.none")}
            </p>
          ) : (
            <div className="mt-8 d-grid gap-6 md:grid-cols-3">
              {upcomingEvents.map((ev, idx) => (
                <EventHoverCard key={ev.id} event={ev} index={idx} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 20-Photo Living Memories Ribbon */}
      <MemoriesRibbon instagramUrl={instagramUrl} />

      {/* Support Appeal & Active Partners */}
      <section className="w-100 py-18">
        <div className="mx-auto w-100 max-w-screen-2xl px-4 sm:px-6 lg:px-10">
          <div className="burgundy-band overflow-hidden rounded-2xl">
            <div className="d-grid align-items-center lg:grid-cols-12">
              <div className="p-8 sm:p-10 lg:col-span-7">
                <p className="d-inline-flex align-items-center gap-2 text-xs fw-semibold tracking-wider text-gold uppercase">
                  <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                  <span>{t("appeal.eyebrow")}</span>
                </p>
                <h2 className="font-editorial mt-2 text-3xl fw-bold sm:text-4xl">{t("appeal.title")}</h2>
                <p className="mt-3 text-sm leading-relaxed text-primary-foreground/88 sm:text-base">
                  {t("appeal.body")}
                </p>
                <div className="mt-6 d-flex flex-wrap gap-3">
                  {donationUrl && (
                    <Button asChild size="lg" variant="ivory">
                      <a href={donationUrl} target="_blank" rel="noopener noreferrer">
                        <span>{t("appeal.donate")}</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                  <Button
                    asChild
                    size="lg"
                    variant="onDark"
                  >
                    <Link href="/support">{t("appeal.booksVolunteer")}</Link>
                  </Button>
                </div>
              </div>
              <div className="h-64 lg:col-span-5 lg:h-full">
                <Photo
                  src={phoenixMedia.youngReaders.url}
                  alt={l(phoenixMedia.youngReaders.altAr, phoenixMedia.youngReaders.altEn)}
                  className="h-100 w-100 object-cover"
                  sizes="(min-width: 1024px) 40vw, 100vw"
                />
              </div>
            </div>
          </div>

          {partners && partners.length > 0 && (
            <div className="mt-12 rounded-2xl border border-border bg-card p-7">
              <div className="d-flex flex-wrap items-center justify-content-between gap-2">
                <h2 className="font-editorial text-2xl fw-bold">
                  {l("شركاء وداعمو مكتبة العنقاء", "Partners & Cultural Allies")}
                </h2>
                {partners.some((p) => p.isDemo) && <DemoBadge />}
              </div>
              <div className="mt-5 d-grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {partners.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border bg-background p-4">
                    <div className="d-flex items-center justify-content-between gap-2">
                      <h3 className="fw-semibold text-foreground">{p.organizationName}</h3>
                      {p.websiteUrl && (
                        <a
                          href={p.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                          aria-label={p.organizationName}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {l(p.descriptionAr, p.descriptionEn)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 rounded-xl border border-border bg-secondary/50 p-6">
            <h2 className="font-editorial text-xl fw-bold">{t("media.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("media.body")}</p>
            <div className="mt-3 d-flex flex-wrap gap-3 text-xs fw-semibold text-primary">
              <span>L&apos;Orient Today</span>
              <span>·</span>
              <span>Days of Palestine</span>
              <span>·</span>
              <span>Shareable</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
