"use client";

import { Globe, LogOut, Menu, Moon, Shield, Sun, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/lib/auth";
import { pick } from "@/lib/localized";
import { phoenixMedia } from "@/lib/phoenix-media";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

import { NAV_LINKS } from "./nav-links";

export function SiteHeader({ initialTheme }: { initialTheme: Theme }) {
  const t = useTranslations("header");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { me, isStaff, logout } = useAuth();
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  };

  const toggleLang = () => {
    const query = searchParams.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { locale: locale === "ar" ? "en" : "ar" });
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.replace("/");
    router.refresh();
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const themeLabel = theme === "dark" ? t("toLight") : t("toDark");
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <header
      className="sticky top-0 z-40 border-b border-border/80 bg-card/95 backdrop-blur-md"
      style={{ borderTop: "3px solid #63252D" }}
    >
      <div className="mx-auto d-flex h-18 w-100 max-w-screen-2xl align-items-center justify-content-between gap-3 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="d-flex align-items-center gap-3 text-foreground transition-opacity hover:opacity-90">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={phoenixMedia.logo.url}
            alt={pick(locale, phoenixMedia.logo.altAr, phoenixMedia.logo.altEn)}
            width={42}
            height={42}
            className="h-10 w-10 rounded-pill border border-primary/40 bg-ivory object-contain p-0.5 shadow-xs"
          />
          <div className="leading-tight">
            <span className="font-editorial d-block text-xl fw-bold tracking-tight text-foreground">
              {pick(locale, "مكتبة العنقاء", "Phoenix Library")}
            </span>
            <span className="d-block text-[11px] text-muted-foreground">{t("tagline")}</span>
          </div>
        </Link>

        <nav className="d-none align-items-center gap-6 lg:flex" aria-label={tNav("primary")}>
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`relative py-1 text-sm fw-medium text-foreground/85 transition-colors hover:text-primary [&.active]:font-semibold [&.active]:text-primary [&.active]:after:absolute [&.active]:after:inset-x-0 [&.active]:after:-bottom-0.5 [&.active]:after:h-0.5 [&.active]:after:rounded-full [&.active]:after:bg-primary ${isActive(item.href) ? "active" : ""}`}
            >
              {tNav(item.key)}
            </Link>
          ))}
        </nav>

        <div className="d-flex align-items-center gap-1.5 sm:gap-2">
          <Button variant="ghost" size="sm" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
            <ThemeIcon className={`h-4 w-4 ${theme === "dark" ? "text-gold" : "text-primary"}`} aria-hidden="true" />
            <span className="d-none sm:inline">{theme === "dark" ? t("light") : t("dark")}</span>
          </Button>

          <Button variant="ghost" size="sm" onClick={toggleLang} aria-label={t("switchLanguage")}>
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{t("otherLanguage")}</span>
          </Button>

          <div className="d-none align-items-center gap-2 sm:flex">
            {me ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/reader" prefetch={false}>
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span className="max-w-28 truncate">{me.profile.fullName || t("myAccount")}</span>
                  </Link>
                </Button>
                {isStaff && (
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/admin" prefetch={false}>
                      <Shield className="h-4 w-4" aria-hidden="true" />
                      <span>{t("admin")}</span>
                    </Link>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={handleLogout} aria-label={t("signOut")}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link href="/auth/login">{t("signIn")}</Link>
              </Button>
            )}
          </div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden" aria-label={t("menu")}>
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side={locale === "ar" ? "right" : "left"} className="w-72">
              <SheetHeader>
                <SheetTitle className="font-editorial">{pick(locale, "مكتبة العنقاء", "Phoenix Library")}</SheetTitle>
              </SheetHeader>
              <div className="mt-6 d-flex flex-col gap-3">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  aria-current={pathname === "/" ? "page" : undefined}
                  className={`py-1.5 text-base hover:text-primary ${pathname === "/" ? "fw-semibold text-primary" : "fw-medium"}`}
                >
                  {tNav("home")}
                </Link>
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`py-1.5 text-base hover:text-primary ${
                      isActive(item.href) ? "fw-semibold text-primary" : "fw-medium text-foreground/85"
                    }`}
                  >
                    {tNav(item.key)}
                  </Link>
                ))}
                <div className="editorial-divider my-2" />
                <Button type="button" variant="outline" onClick={toggleTheme} className="justify-content-start gap-2">
                  <ThemeIcon className={`h-4 w-4 ${theme === "dark" ? "text-gold" : "text-primary"}`} aria-hidden="true" />
                  <span>{themeLabel}</span>
                </Button>
                {me ? (
                  <>
                    <Button asChild variant="outline" onClick={() => setMobileOpen(false)}>
                      <Link href="/reader" prefetch={false}>{t("readerDashboard")}</Link>
                    </Button>
                    {isStaff && (
                      <Button asChild variant="secondary" onClick={() => setMobileOpen(false)}>
                        <Link href="/admin" prefetch={false}>{t("adminDashboard")}</Link>
                      </Button>
                    )}
                    <Button variant="ghost" onClick={handleLogout}>
                      {t("signOut")}
                    </Button>
                  </>
                ) : (
                  <Button asChild onClick={() => setMobileOpen(false)}>
                    <Link href="/auth/login">{t("signInOrRegister")}</Link>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
