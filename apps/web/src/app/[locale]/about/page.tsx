import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { Button } from "@/components/ui/button";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { getPhotos } from "@/lib/photos-server";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("aboutTitle"),
    description: t("aboutDescription"),
    openGraph: { title: t("aboutTitle"), description: t("aboutDescription") },
  };
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "about" });
  const photos = await getPhotos(locale);

  const timeline = (["rescue", "displacement", "opening", "today"] as const).map((id) => ({
    id,
    period: t(`timeline.${id}.period`),
    title: t(`timeline.${id}.title`),
    desc: t(`timeline.${id}.desc`),
    photo: { rescue: photos.rescueHall, displacement: photos.displacementCart, opening: photos.childrenHall, today: photos.cinemaNight }[id],
  }));

  return (
    <div>
      <PageMasthead
        tone="burgundy"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.emblemWall, photos.foundersFlag]}
      />
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Photo Collage Strip */}
        <div className="d-grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[photos.childrenHall, photos.shelvesDesk, photos.readerCoffee, photos.youngReaders].map((photo) => (
            <figure
              key={photo.key}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-card"
            >
              <Photo
                src={photo.url}
                alt={photo.alt}
                className="h-100 w-100 object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                sizes="(min-width: 640px) 25vw, 50vw"
              />
              <figcaption className="event-card-scrim absolute inset-x-0 bottom-0 p-3 pt-10 text-xs fw-medium text-espresso-foreground">
                {photo.caption}
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-12 d-grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-2xl fw-bold text-primary">{t("vision.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("vision.body")}</p>
          </section>
          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-2xl fw-bold text-olive">{t("mission.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("mission.body")}</p>
          </section>
        </div>

        <section className="mt-14">
          <h2 className="font-editorial text-3xl fw-bold">{t("founders.title")}</h2>
          <div className="mt-6 d-grid align-items-center gap-6 lg:grid-cols-12">
            <figure className="overflow-hidden rounded-2xl border border-border bg-card lg:col-span-5">
              <Photo
                src={photos.foundersFlag.url}
                alt={photos.foundersFlag.alt}
                className="h-80 w-100 object-cover object-top"
                sizes="(min-width: 1024px) 40vw, 100vw"
              />
            </figure>
            <div className="d-grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {(["first", "second"] as const).map((id) => ({ id, name: t(`founders.${id}.name`), role: t(`founders.${id}.role`) })).map((f) => (
                <div key={f.id} className="rounded-xl border border-border bg-card p-6">
                  <h3 className="font-editorial text-2xl fw-bold">{f.name}</h3>
                  <p className="mt-1 text-sm fw-medium text-primary">{f.role}</p>
                </div>
              ))}
              <div className="overflow-hidden rounded-xl border border-border bg-card sm:col-span-2">
                <Photo
                  src={photos.interiorDetails.url}
                  alt={photos.interiorDetails.alt}
                  className="h-52 w-100 object-cover"
                  sizes="(min-width: 1024px) 55vw, 100vw"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-2">
            <h2 className="font-editorial text-3xl fw-bold">{t("timeline.title")}</h2>
            <p className="text-xs text-muted-foreground">{t("timeline.hint")}</p>
          </div>
          <div className="mt-6 d-grid gap-6 md:grid-cols-2">
            {timeline.map((step) => (
              <article
                key={step.id}
                tabIndex={0}
                className="group relative d-flex min-h-[340px] cursor-pointer flex-col justify-content-end overflow-hidden rounded-2xl border border-border bg-espresso text-espresso-foreground shadow-sm transition-all duration-500 hover:-translate-y-1 hover:border-gold/70 hover:shadow-xl focus:border-gold/70"
              >
                <Photo
                  src={step.photo.url}
                  alt={step.photo.alt}
                  className="absolute inset-0 h-100 w-100 object-cover transition-transform duration-700 ease-out group-hover:scale-110 group-focus:scale-110"
                  sizes="(min-width: 768px) 50vw, 100vw"
                />
                <div className="event-card-scrim absolute inset-0" />
                <div className="relative z-10 p-6">
                  <p className="phx-badge phx-badge-primary border border-gold/30">{step.period}</p>
                  <h3 className="font-editorial mt-2 text-2xl fw-bold text-espresso-foreground transition-colors duration-300 group-hover:text-gold">
                    {step.title}
                  </h3>
                  <div className="d-grid grid-rows-[0fr] opacity-0 transition-all duration-500 ease-out group-hover:mt-2.5 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus:mt-2.5 group-focus:grid-rows-[1fr] group-focus:opacity-100">
                    <p className="overflow-hidden text-sm leading-relaxed text-espresso-foreground/90">
                      {step.desc}
                    </p>
                  </div>
                  <p className="mt-1.5 text-xs text-espresso-foreground/80 transition-opacity duration-300 group-hover:hidden group-focus:hidden">
                    {step.desc.slice(0, 78)}…
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <MemoriesRibbon
        title={t("ribbon.title")}
        subtitle={t("ribbon.subtitle")}
      />

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-border bg-secondary/70 p-8">
          <h2 className="font-editorial text-2xl fw-bold">{t("press.title")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("press.body")}</p>
          <div className="mt-6 d-flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/catalog">{t("press.catalogCta")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/support">{t("press.supportCta")}</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
