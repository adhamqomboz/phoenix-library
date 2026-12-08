"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Link } from "@/i18n/navigation";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("error");
  useEffect(() => console.error(error), [error]);

  return (
    <div className="d-flex min-h-[60vh] align-items-center justify-content-center bg-background px-4 py-18">
      <div className="max-w-md text-center">
        <h1 className="text-xl fw-semibold tracking-tight text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("body")}</p>
        <div className="mt-6 d-flex flex-wrap justify-content-center gap-2">
          <button
            onClick={reset}
            className="d-inline-flex align-items-center justify-content-center rounded-md bg-primary px-4 py-2 text-sm fw-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("retry")}
          </button>
          <Link
            href="/"
            className="d-inline-flex align-items-center justify-content-center rounded-md border border-input bg-background px-4 py-2 text-sm fw-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
