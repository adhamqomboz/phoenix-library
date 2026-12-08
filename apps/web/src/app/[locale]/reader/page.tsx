import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ReaderDashboard } from "@/components/reader/ReaderDashboard";

export async function generateMetadata({ params }: PageProps<"/[locale]/reader">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("readerTitle") };
}

export default async function ReaderPage({ params }: PageProps<"/[locale]/reader">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ReaderDashboard />;
}
