import type { PublicSettings } from "@phoenix/shared";
import { Clock, ExternalLink, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ContactForm } from "@/components/forms/ContactForm";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Photo } from "@/components/ui/Photo";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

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
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const settings = await apiGetOrNull<PublicSettings>("/settings/public");
  const contactInfo = settings?.contact_info;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="d-grid align-items-center gap-6 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-12">
        <div className="p-7 sm:p-9 lg:col-span-7">
          <p className="text-xs fw-semibold tracking-widest text-primary uppercase">
            {l("أبوابنا مفتوحة لكم", "Our Doors Are Open")}
          </p>
          <h1 className="font-editorial mt-2 text-4xl fw-bold sm:text-5xl">{l("تواصل معنا", "Contact Us")}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {l(
              "يسعدنا تلقي استفسارات القراء والباحثين والصحفيين والجهات الداعمة من غزة ومن حول العالم.",
              "We welcome inquiries from readers, researchers, journalists, and international supporters.",
            )}
          </p>
        </div>
        <div className="d-grid h-52 grid-cols-2 gap-1 lg:col-span-5 lg:h-60">
          <Photo
            src={phoenixMedia.interiorDetails.url}
            alt={l(phoenixMedia.interiorDetails.altAr, phoenixMedia.interiorDetails.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
          <Photo
            src={phoenixMedia.litBookcase.url}
            alt={l(phoenixMedia.litBookcase.altAr, phoenixMedia.litBookcase.altEn)}
            className="h-100 w-100 object-cover"
            sizes="(min-width: 1024px) 22vw, 50vw"
            loading="eager"
          />
        </div>
      </div>

      <div className="mt-8 d-grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm">
            <div className="d-flex align-items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="fw-semibold">{l("الموقع", "Location")}</p>
                <p className="text-muted-foreground">
                  {l(contactInfo?.location_ar ?? "", contactInfo?.location_en ?? "")}
                </p>
              </div>
            </div>
            <div className="d-flex align-items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="fw-semibold">{l("ساعات العمل", "Opening Hours")}</p>
                <p className="text-muted-foreground">
                  {l(contactInfo?.working_hours_ar ?? "", contactInfo?.working_hours_en ?? "")}
                </p>
              </div>
            </div>
            <div className="d-flex align-items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div>
                <p className="fw-semibold">{l("البريد الإلكتروني", "Email")}</p>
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
                <span>Instagram @phoenix_library1</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-xl fw-bold">{l("الأسئلة الشائعة", "FAQ")}</h2>
            <Accordion type="single" collapsible className="mt-3">
              <AccordionItem value="q1">
                <AccordionTrigger>{l("هل تبيع مكتبة العنقاء الكتب؟", "Does Phoenix Library sell books?")}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  {l(
                    "لا، مكتبة العنقاء مكتبة مجتمعية ثقافية تعتمد على الإعارة المجانية فقط ولا تبيع الكتب.",
                    "No. Phoenix Library is strictly a non-commercial community lending library.",
                  )}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="q2">
                <AccordionTrigger>{l("كيف أحجز كتاباً للإعارة؟", "How do I reserve a book?")}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  {l(
                    "أنشئ حساب قارئ مجانياً، اختر الكتاب المتاح من الفهرس واضغط على «احجز هذه النسخة»، ثم تابع الموافقة في لوحة القارئ.",
                    "Create a free reader account, select an available copy from the catalog, click Reserve Copy, and track approval in your Reader Dashboard.",
                  )}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="q3">
                <AccordionTrigger>
                  {l("هل يمكن استعارة الكتب النادرة خارج المكتبة؟", "Can rare books be borrowed off-site?")}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  {l(
                    "الكتب النادرة والمقتنيات التراثية مخصصة للمطالعة الداخلية داخل المكتبة حفاظاً على سلامتها.",
                    "Rare and heritage volumes are restricted to in-library reference to ensure preservation.",
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
          <h2 className="font-editorial text-2xl fw-bold">{l("أرسل رسالة", "Send a Message")}</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
