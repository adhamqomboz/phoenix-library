import "@/styles/layer-order.css";
import "@/styles/globals.css";

import type { MeResponse, PublicSettings } from "@phoenix/shared";
import type { Metadata, Viewport } from "next";
import { Amiri, DM_Sans, Fraunces, IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { routing } from "@/i18n/routing";
import { apiGetOrNull } from "@/lib/api-server";
import { dirOf } from "@/lib/localized";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

import { Providers } from "../providers";

// Self-hosted at build time: visitors never call Google Fonts.
// Only the weights the pages render (measured): display text is always 600/700, which both
// resolve to Amiri 700; body text uses 400/500/600 (<strong> falls back to 600). No italics.
// Arabic faces are preloaded (Arabic is the default locale); the Latin-only faces load on
// demand so Arabic visitors don't download them up front.
const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["700"], variable: "--font-amiri", display: "swap" });
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600"], variable: "--font-plex-arabic", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-fraunces", display: "swap", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dm-sans", display: "swap", preload: false });
const fontVariables = [amiri, plexArabic, fraunces, dmSans].map((f) => f.variable).join(" ");

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(siteUrl),
    title: { default: t("defaultTitle"), template: `%s | ${t("siteName")}` },
    description: t("description"),
    icons: { icon: "/favicon.png" },
    openGraph: { siteName: t("siteName"), type: "website", locale: locale === "ar" ? "ar_PS" : "en_US" },
    twitter: { card: "summary_large_image" },
    alternates: { languages: { ar: "/ar", en: "/en" } },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  const signedIn = cookieStore.has("phx_session");
  const tCommon = await getTranslations({ locale, namespace: "common" });

  const [settings, me] = await Promise.all([
    apiGetOrNull<PublicSettings>("/settings/public"),
    signedIn ? apiGetOrNull<MeResponse>("/auth/me", { withCookies: true }) : null,
  ]);

  return (
    <html lang={locale} dir={dirOf(locale)} className={`${theme === "dark" ? "dark " : ""}${fontVariables}`}>
      <body>
        <NextIntlClientProvider>
          <Providers initialMe={me} dir={dirOf(locale)}>
            <a href="#main-content" className="phx-skip-link">
              {tCommon("skipToContent")}
            </a>
            <div className="d-flex min-vh-100 w-100 flex-col overflow-x-clip bg-background text-foreground">
              <SiteHeader initialTheme={theme} />
              <main id="main-content" tabIndex={-1} className="w-100 flex-1 outline-none">
                {children}
              </main>
              <SiteFooter settings={settings} />
            </div>
            <Toaster position="bottom-center" />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
