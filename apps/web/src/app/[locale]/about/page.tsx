import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { MemoriesRibbon } from "@/components/gallery/MemoriesRibbon";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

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
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const timeline = [
    {
      periodAr: "بداية المبادرة",
      periodEn: "Grassroots Rescue",
      titleAr: "إنقاذ الكتب من تحت الركام",
      titleEn: "Rescuing Books From the Rubble",
      descAr:
        "انطلق عمر حمد وإبراهيم المصري لإنقاذ الكتب من مكتبة الهلال الأحمر (نحو ١٠٠ كتاب)، ومكتبة إدوارد سعيد في بيت لاهيا (نحو ٧٠ كتاباً)، ومكتبة الجامعة الإسلامية (نحو ١٠٠٠ كتاب).",
      descEn:
        "Omar Hamad and Ibrahim Al-Masri rescued surviving volumes from the Red Crescent (~100 books), Edward Said Library in Beit Lahia (~70 books), and the Islamic University (~1,000 books).",
      photo: phoenixMedia.rescueHall,
    },
    {
      periodAr: "رحلة الصمود",
      periodEn: "13 Displacements",
      titleAr: "المكتبة في الخيمة وعلى ضوء الشموع",
      titleEn: "The Tent Library & Candlelight Cataloging",
      descAr:
        "تنقّلت الكتب المُنقذة عبر ١٣ نزوحاً على عربات بسيطة وحُفظت داخل الخيام، وجرى فرزها وتنظيفها على ضوء الشموع خلال انقطاع الكهرباء.",
      descEn:
        "Carried across thirteen displacements on simple carts and safeguarded inside tents, the rescued books were sorted and protected by candlelight through blackouts.",
      photo: phoenixMedia.displacementCart,
    },
    {
      periodAr: "تأسيس المكان",
      periodEn: "Opening the Sanctuary",
      titleAr: "افتتاح مكتبة العنقاء في غزة",
      titleEn: "Opening Phoenix Library in Gaza",
      descAr:
        "بعد شهرين من البحث عن مكان هادئ وخمسة أشهر من التجهيز بدعم المتبرعين، فُتحت الأبواب للقرّاء والأطفال والكتّاب مجاناً بالكامل.",
      descEn:
        "After two months searching for a quiet refuge and five months building it with global solidarity, Phoenix Library opened free of charge for Gaza's readers and children.",
      photo: phoenixMedia.childrenHall,
    },
    {
      periodAr: "اليوم والمستقبل",
      periodEn: "Today & Beyond",
      titleAr: "حياة ثقافية نابضة ومنصة رقمية للعالم",
      titleEn: "Living Cultural Hub & Global Digital Platform",
      descAr:
        "تحتضن المكتبة اليوم حلقات قراءة، أمسيات شعرية، عروضاً سينمائية، ودورات كتابة إبداعية، إلى جانب فهرس رقمي وأرشيف لتوثيق الكتب المُنقذة.",
      descEn:
        "Today the sanctuary hosts reading circles, poetry nights, cinema screenings, and creative writing workshops alongside an online lending catalog and rescued-books archive.",
      photo: phoenixMedia.cinemaNight,
    },
  ];

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="d-grid align-items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs fw-semibold tracking-widest text-primary uppercase">
              {l("قصتنا وهويتنا", "Our Story & Mission")}
            </p>
            <h1 className="font-editorial mt-2 text-4xl fw-bold sm:text-5xl">
              {l("عن مكتبة العنقاء", "About Phoenix Library")}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {l(
                "مكتبة العنقاء مبادرة ثقافية مجتمعية في قطاع غزة أسسها عمر حمد وإبراهيم المصري انطلاقاً من جهود إنقاذ الكتب من تحت الأنقاض وإتاحتها مجاناً بالكامل للقرّاء والأطفال والطلاب والباحثين.",
                "Phoenix Library is a Palestinian community cultural library in Gaza founded by Omar Hamad and Ibrahim Al-Masri, born from rescuing books beneath the rubble and offering free reading access to children, students, and researchers.",
              )}
            </p>
          </div>
          <figure className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-6">
            <Photo
              src={phoenixMedia.emblemWall.url}
              alt={l(phoenixMedia.emblemWall.altAr, phoenixMedia.emblemWall.altEn)}
              className="h-72 w-100 object-cover sm:h-88"
              sizes="(min-width: 1024px) 50vw, 100vw"
              loading="eager"
            />
          </figure>
        </div>

        {/* Photo Collage Strip */}
        <div className="mt-10 d-grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[phoenixMedia.childrenHall, phoenixMedia.shelvesDesk, phoenixMedia.readerCoffee, phoenixMedia.youngReaders].map(
            (photo) => (
              <figure key={photo.url} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-card">
                <Photo
                  src={photo.url}
                  alt={l(photo.altAr, photo.altEn)}
                  className="h-100 w-100 object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  sizes="(min-width: 640px) 25vw, 50vw"
                />
                <figcaption className="event-card-scrim absolute inset-x-0 bottom-0 p-3 pt-10 text-xs fw-medium text-espresso-foreground">
                  {l(photo.captionAr, photo.captionEn)}
                </figcaption>
              </figure>
            ),
          )}
        </div>

        <div className="mt-12 d-grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-2xl fw-bold text-primary">{l("الرؤية", "Vision")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {l(
                "أن تكون مكتبة العنقاء منارة ثقافية مستدامة تحفظ الذاكرة الفلسطينية، وتفتح نافذة حرة للمعرفة والإنتاج الأدبي، وتصل بصوت قرّاء غزة إلى العالم.",
                "To serve as an enduring cultural beacon preserving Palestinian memory, nurturing free access to knowledge, and connecting Gaza's readers with the world.",
              )}
            </p>
          </section>
          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-2xl fw-bold text-olive">{l("الرسالة", "Mission")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {l(
                "توفير الكتب وإعارتها مجاناً دون أي طابع تجاري، وتوثيق الكتب المُنقذة، وتنظيم الأنشطة الثقافية للطلاب والأطفال والكتّاب.",
                "Providing free community book lending without commercial barriers, documenting rescued books, and hosting inclusive literary programs for students, children, and writers.",
              )}
            </p>
          </section>
        </div>

        <section className="mt-14">
          <h2 className="font-editorial text-3xl fw-bold">{l("المؤسسون وفريق المكتبة", "Founders & Sanctuary Team")}</h2>
          <div className="mt-6 d-grid align-items-center gap-6 lg:grid-cols-12">
            <figure className="overflow-hidden rounded-2xl border border-border bg-card lg:col-span-5">
              <Photo
                src={phoenixMedia.foundersFlag.url}
                alt={l(phoenixMedia.foundersFlag.altAr, phoenixMedia.foundersFlag.altEn)}
                className="h-80 w-100 object-cover object-top"
                sizes="(min-width: 1024px) 40vw, 100vw"
              />
            </figure>
            <div className="d-grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  nameAr: "عمر حمد",
                  nameEn: "Omar Hamad",
                  roleAr: "شريك مؤسس — مبادرة مكتبة العنقاء",
                  roleEn: "Co-Founder — Phoenix Library Initiative",
                },
                {
                  nameAr: "إبراهيم المصري",
                  nameEn: "Ibrahim Al-Masri",
                  roleAr: "شريك مؤسس — مبادرة مكتبة العنقاء",
                  roleEn: "Co-Founder — Phoenix Library Initiative",
                },
              ].map((f) => (
                <div key={f.nameEn} className="rounded-xl border border-border bg-card p-6">
                  <h3 className="font-editorial text-2xl fw-bold">{l(f.nameAr, f.nameEn)}</h3>
                  <p className="mt-1 text-sm fw-medium text-primary">{l(f.roleAr, f.roleEn)}</p>
                </div>
              ))}
              <div className="overflow-hidden rounded-xl border border-border bg-card sm:col-span-2">
                <Photo
                  src={phoenixMedia.interiorDetails.url}
                  alt={l(phoenixMedia.interiorDetails.altAr, phoenixMedia.interiorDetails.altEn)}
                  className="h-52 w-100 object-cover"
                  sizes="(min-width: 1024px) 55vw, 100vw"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-2">
            <h2 className="font-editorial text-3xl fw-bold">{l("مراحل التأسيس بالصور", "Photographic Timeline")}</h2>
            <p className="text-xs text-muted-foreground">
              {l("مرّر على كل مرحلة لقراءة التفاصيل الكاملة", "Hover each milestone to reveal its story")}
            </p>
          </div>
          <div className="mt-6 d-grid gap-6 md:grid-cols-2">
            {timeline.map((step) => (
              <article
                key={step.periodEn}
                tabIndex={0}
                className="group relative d-flex min-h-[340px] cursor-pointer flex-col justify-content-end overflow-hidden rounded-2xl border border-border bg-espresso text-espresso-foreground shadow-sm transition-all duration-500 hover:-translate-y-1 hover:border-gold/70 hover:shadow-xl focus:border-gold/70"
              >
                <Photo
                  src={step.photo.url}
                  alt={l(step.photo.altAr, step.photo.altEn)}
                  className="absolute inset-0 h-100 w-100 object-cover transition-transform duration-700 ease-out group-hover:scale-110 group-focus:scale-110"
                  sizes="(min-width: 768px) 50vw, 100vw"
                />
                <div className="event-card-scrim absolute inset-0" />
                <div className="relative z-10 p-6">
                  <p className="phx-badge phx-badge-primary border border-gold/30">
                    {l(step.periodAr, step.periodEn)}
                  </p>
                  <h3 className="font-editorial mt-2 text-2xl fw-bold text-espresso-foreground transition-colors duration-300 group-hover:text-gold">
                    {l(step.titleAr, step.titleEn)}
                  </h3>
                  <div className="d-grid grid-rows-[0fr] opacity-0 transition-all duration-500 ease-out group-hover:mt-2.5 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus:mt-2.5 group-focus:grid-rows-[1fr] group-focus:opacity-100">
                    <p className="overflow-hidden text-sm leading-relaxed text-espresso-foreground/90">
                      {l(step.descAr, step.descEn)}
                    </p>
                  </div>
                  <p className="mt-1.5 text-xs text-espresso-foreground/80 transition-opacity duration-300 group-hover:hidden group-focus:hidden">
                    {l(step.descAr, step.descEn).slice(0, 78)}…
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <MemoriesRibbon
        title={l("شريط ذكريات وصور مكتبة العنقاء", "Phoenix Library Photo & Memories Ribbon")}
        subtitle={l(
          "عشرون لقطة حقيقية توثق رحلة المكتبة من تحت الركام وخيام النزوح إلى رفوف القراءة وأمسيات السينما في غزة.",
          "Twenty real photographs tracing our journey from rubble and tents to glowing shelves and cinema evenings in Gaza.",
        )}
      />

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-border bg-secondary/70 p-8">
          <h2 className="font-editorial text-2xl fw-bold">
            {l("التغطية الإعلامية والمجتمعية", "Media Coverage & Community Impact")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {l(
              "حظيت مكتبة العنقاء باهتمام وتغطيات صحفية دولية ومحلية (من بينها L'Orient Today وDays of Palestine وShareable) سلطت الضوء على إنقاذ الكتب النادرة والإعارة المجانية والتخطيط لمساحة بودكاست ثقافي داخل المكتبة.",
              "Phoenix Library has been featured by international and Palestinian publications including L'Orient Today, Days of Palestine, and Shareable, highlighting rescued heritage books, free lending, and plans for an in-library podcast space.",
            )}
          </p>
          <div className="mt-6 d-flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/catalog">{l("تصفح فهرس الكتب", "Browse Catalog")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/support">{l("ادعم المكتبة", "Support Us")}</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
