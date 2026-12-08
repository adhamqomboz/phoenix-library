import { useTranslations } from "next-intl";

export function DemoBadge({ className = "" }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <span
      className={`d-inline-flex align-items-center rounded border border-gold/60 bg-secondary px-2 py-0.5 text-xs fw-medium text-muted-foreground ${className}`}
    >
      {t("demo")}
    </span>
  );
}

export function DemoBanner({ message }: { message: string }) {
  const t = useTranslations("common");
  return (
    <div className="rounded-md border border-gold/50 bg-secondary/80 px-4 py-2.5 text-sm text-foreground">
      <strong className="fw-semibold text-primary">{t("note")}</strong>
      {message}
    </div>
  );
}
