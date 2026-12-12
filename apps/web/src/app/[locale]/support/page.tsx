import type { PublicSettings } from "@phoenix/shared";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { SupportForms } from "@/components/forms/SupportForms";
import { Button } from "@/components/ui/button";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { Photo } from "@/components/ui/Photo";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/support">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("supportTitle"),
    description: t("supportDescription"),
    openGraph: { title: t("supportTitle"), description: t("supportDescription") },
  };
}

export default async function SupportPage({ params }: PageProps<"/[locale]/support">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const settings = await apiGetOrNull<PublicSettings>("/settings/public");
  const donationUrl = settings?.official_donation_url?.url;

  return (
    <div>
      <PageMasthead
        locale={locale}
        tone="burgundy"
        title={l("ادعم مكتبة العنقاء", "Support Phoenix Library")}
        lead={l(
          "استدامة المكتبة تقوم على تكاتف القراء والداعمين والمؤسسات الثقافية حول العالم.",
          "Phoenix Library stays alive through community solidarity, book donations, volunteers, and cultural partnerships.",
        )}
        photos={[phoenixMedia.youngReaders, phoenixMedia.childrenHall]}
      >
        {donationUrl && (
          <div style={{ marginTop: "2.5rem" }}>
            <Button asChild size="lg" variant="ivory" className="px-7 text-base fw-semibold">
              <a href={donationUrl} target="_blank" rel="noopener noreferrer">
                <span>{l("ادعم عبر حملة Chuffed الرسمية", "Give via the Official Chuffed Appeal")}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}
      </PageMasthead>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Official Financial Support Card */}
        <section className="phx-field-night overflow-hidden rounded-2xl">
          <div className="d-grid align-items-center lg:grid-cols-12">
            <div className="p-7 sm:p-9 lg:col-span-7">
              <h2 className="font-editorial text-2xl fw-bold sm:text-3xl">
                {l("حملة التمويل الجماعي المعتمدة عبر Chuffed", "Verified Chuffed Emergency Appeal")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-foreground/88">
                {l(
                  "لضمان استمرار خدمات المكتبة مجاناً للأطفال والقرّاء في غزة، تغطي الحملة أربعة احتياجات عاجلة: إيجار المكان، الكهرباء والطاقة، الاتصال بالإنترنت، والمنحة الأساسية لفريق العمل (٥ أشخاص).",
                  "To keep every service free for Gaza's children and readers, our official Chuffed appeal funds four urgent needs: premises rent, electricity & power, internet connectivity, and basic stipends for our team of five.",
                )}
              </p>
              {donationUrl && (
                <div className="mt-5">
                  <Button asChild size="lg" variant="ivory">
                    <a href={donationUrl} target="_blank" rel="noopener noreferrer">
                      <span>{l("الانتقال إلى حملة Chuffed الرسمية", "Open Official Chuffed Campaign")}</span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              )}
            </div>
            <div className="h-64 lg:col-span-5 lg:h-full">
              <Photo
                src={phoenixMedia.childrenHall.url}
                alt={l(phoenixMedia.childrenHall.altAr, phoenixMedia.childrenHall.altEn)}
                className="h-100 w-100 object-cover"
                sizes="(min-width: 1024px) 40vw, 100vw"
                loading="eager"
              />
            </div>
          </div>
        </section>

        <div className="mt-8 d-grid gap-4 sm:grid-cols-3">
          {[
            { photo: phoenixMedia.shelvesDesk, titleAr: "إثراء رفوف الكتب", titleEn: "Enrich the Shelves" },
            { photo: phoenixMedia.packingBooks, titleAr: "التطوع والفهرسة", titleEn: "Volunteer & Catalog" },
            { photo: phoenixMedia.cinemaNight, titleAr: "شراكات ثقافية وأكاديمية", titleEn: "Cultural Partnerships" },
          ].map((card) => (
            <figure key={card.titleEn} className="relative h-40 overflow-hidden rounded-xl border border-border">
              <Photo
                src={card.photo.url}
                alt={l(card.photo.altAr, card.photo.altEn)}
                className="h-100 w-100 object-cover"
                sizes="(min-width: 640px) 33vw, 100vw"
              />
              <figcaption className="photo-scrim absolute inset-x-0 bottom-0 p-3 pt-8 text-sm fw-semibold text-espresso-foreground">
                {l(card.titleAr, card.titleEn)}
              </figcaption>
            </figure>
          ))}
        </div>

        <SupportForms />
      </div>
    </div>
  );
}
