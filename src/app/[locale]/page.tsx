import { redirect } from "next/navigation";
import { getCurrentActor } from "@/modules/identity/http";

export default async function LocaleRootPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (actor) {
    redirect(`/${locale}/dashboard`);
  }
  redirect(`/${locale}/login`);
}
