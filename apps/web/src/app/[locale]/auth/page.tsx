import { redirect } from "next/navigation";

export default async function AuthIndexPage({ params }: PageProps<"/[locale]/auth">) {
  const { locale } = await params;
  redirect(`/${locale}/auth/login`);
}
