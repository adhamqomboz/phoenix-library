import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <div className="d-flex min-h-[60vh] align-items-center justify-content-center bg-background px-4 py-18">
      <div className="max-w-md text-center">
        <h1 className="text-7xl fw-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl fw-semibold text-foreground">{t("title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("body")}</p>
        <div className="mt-6">
          <Link
            href="/"
            className="d-inline-flex align-items-center justify-content-center rounded-md bg-primary px-4 py-2 text-sm fw-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
