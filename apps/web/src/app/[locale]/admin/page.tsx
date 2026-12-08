import type { MeResponse } from "@phoenix/shared";
import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { apiGetOrNull } from "@/lib/api-server";
import { pick } from "@/lib/localized";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("adminTitle") };
}

export default async function AdminPage({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const l = (ar: string, en: string) => pick(locale, ar, en);

  const me = await apiGetOrNull<MeResponse>("/auth/me", { withCookies: true });
  if (!me) {
    redirect(`/${locale}/auth/login?next=/${locale}/admin`);
  }

  const isStaff = me.roles.includes("admin") || me.roles.includes("librarian");
  if (!isStaff) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" aria-hidden="true" />
        <h1 className="font-editorial mt-4 text-2xl fw-bold">
          {l("لوحة محمية لفريق المكتبة فقط", "This dashboard is restricted to Phoenix Library staff")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {l(
            "هذه الصفحة متاحة لأمناء المكتبة والمديرين فقط. يمكنك متابعة حجوزاتك وإعاراتك من لوحة القارئ.",
            "This area is reserved for librarians and administrators. Visit your Reader Dashboard for loans and reservations.",
          )}
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link href="/reader">{l("الذهاب إلى لوحة القارئ", "Go to Reader Dashboard")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <AdminShell me={me} />;
}
