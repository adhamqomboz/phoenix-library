import type { PublicSettings } from "@phoenix/shared";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";

const DEFAULT_INSTAGRAM = "https://www.instagram.com/phoenix_library1/";

export async function SiteFooter({ settings }: { settings: PublicSettings | null }) {
  const t = await getTranslations("footer");
  const locale = await getLocale();
  const donationUrl = settings?.official_donation_url?.url;

  return (
    <footer className="editorial-band border-t border-border">
      <div className="phx-wrap" style={{ paddingTop: "clamp(3.5rem, 7vw, 6rem)" }}>
        <p className="phx-footer-close" aria-hidden="true">
          {pick(locale, "من بين الركام، ", "From the rubble, ")}
          <span>{pick(locale, "تنهض المعرفة", "knowledge rises")}</span>
        </p>
      </div>
      <div className="mx-auto d-grid w-100 max-w-screen-2xl gap-10 px-4 pb-14 sm:px-6 md:grid-cols-4 lg:px-10">
        <div className="md:col-span-2">
          <div className="d-flex align-items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={phoenixMedia.logo.url}
              alt={pick(locale, phoenixMedia.logo.altAr, phoenixMedia.logo.altEn)}
              width={44}
              height={44}
              className="h-11 w-11 rounded-pill border border-gold/50 bg-ivory object-contain p-0.5"
            />
            <div>
              <p className="font-editorial text-2xl fw-bold text-espresso-foreground">
                {pick(locale, "مكتبة العنقاء", "Phoenix Library")}
              </p>
              <p className="text-xs text-gold">{t("motto")}</p>
            </div>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-espresso-foreground/85">{t("about")}</p>
          <div className="mt-5 d-flex flex-wrap gap-3">
            {donationUrl && (
              <a
                href={donationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="d-inline-flex align-items-center rounded-md bg-ivory px-4 py-2 text-sm fw-semibold text-espresso transition-opacity hover:opacity-90"
              >
                {t("supportCampaign")}
              </a>
            )}
            <a
              href={settings?.instagram_url?.url || DEFAULT_INSTAGRAM}
              target="_blank"
              rel="noopener noreferrer"
              className="d-inline-flex align-items-center rounded-md border border-gold/45 px-4 py-2 text-sm fw-medium text-espresso-foreground transition-colors hover:border-gold hover:bg-white/10"
            >
              Instagram @phoenix_library1
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm fw-semibold text-gold">{t("explore")}</h3>
          <ul className="list-unstyled mt-3 mb-0 space-y-2 text-sm text-espresso-foreground/85">
            <li>
              <Link href="/catalog" className="hover:text-gold">
                {t("catalog")}
              </Link>
            </li>
            <li>
              <Link href="/archive" className="hover:text-gold">
                {t("archive")}
              </Link>
            </li>
            <li>
              <Link href="/events" className="hover:text-gold">
                {t("events")}
              </Link>
            </li>
            <li>
              <Link href="/journal" className="hover:text-gold">
                {t("journal")}
              </Link>
            </li>
            <li>
              <Link href="/podcast" className="hover:text-gold">
                {t("podcast")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm fw-semibold text-gold">{t("community")}</h3>
          <ul className="list-unstyled mt-3 mb-0 space-y-2 text-sm text-espresso-foreground/85">
            <li>
              <Link href="/about" className="hover:text-gold">
                {t("story")}
              </Link>
            </li>
            <li>
              <Link href="/support" className="hover:text-gold">
                {t("support")}
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-gold">
                {t("contact")}
              </Link>
            </li>
            <li>
              <Link href="/reader" prefetch={false} className="hover:text-gold">
                {t("reader")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gold/20 px-4 py-4 text-center text-xs text-espresso-foreground/75">
        {t("bottom")}
      </div>
    </footer>
  );
}
