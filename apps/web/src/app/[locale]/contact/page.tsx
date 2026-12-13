import type { PublicSettings } from "@phoenix/shared";
import { Clock, ExternalLink, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ContactForm } from "@/components/forms/ContactForm";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { getPhotos } from "@/lib/photos-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("contactTitle"),
    description: t("contactDescription"),
    openGraph: { title: t("contactTitle"), description: t("contactDescription") },
  };
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "contact" });
  const l = (ar: string, en: string) => pick(locale, ar, en);
  const photos = await getPhotos(locale);

  const settings = await apiGetOrNull<PublicSettings>("/settings/public");
  const contactInfo = settings?.contact_info;

  return (
    <div>
      <PageMasthead
        tone="plain"
        title={t("title")}
        lead={t("lead")}
        photos={[photos.interiorDetails, photos.litBookcase]}
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mt-8 d-grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm">
              <div className="d-flex align-items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                <div>
                  <p className="fw-semibold">{t("location")}</p>
                  <p className="text-muted-foreground">
                    {l(contactInfo?.location_ar ?? "", contactInfo?.location_en ?? "")}
                  </p>
                </div>
              </div>
              <div className="d-flex align-items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                <div>
                  <p className="fw-semibold">{t("hours")}</p>
                  <p className="text-muted-foreground">
                    {l(contactInfo?.working_hours_ar ?? "", contactInfo?.working_hours_en ?? "")}
                  </p>
                </div>
              </div>
              <div className="d-flex align-items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                <div>
                  <p className="fw-semibold">{t("email")}</p>
                  <p className="text-muted-foreground">{contactInfo?.email || "—"}</p>
                </div>
              </div>
              <div className="border-t border-border pt-4">
                <a
                  href={settings?.instagram_url?.url || "https://www.instagram.com/phoenix_library1/"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="d-inline-flex align-items-center gap-1.5 fw-medium text-primary hover:underline"
                >
                  <span>{t("instagram")}</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <h2 className="font-editorial text-xl fw-bold">{t("faq.title")}</h2>
              <Accordion type="single" collapsible className="mt-3">
                {(["1", "2", "3"] as const).map((n) => (
                  <AccordionItem key={n} value={`q${n}`}>
                    <AccordionTrigger>{t(`faq.q${n}`)}</AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground">{t(`faq.a${n}`)}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
            <h2 className="font-editorial text-2xl fw-bold">{t("sendMessage")}</h2>
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  );
}
