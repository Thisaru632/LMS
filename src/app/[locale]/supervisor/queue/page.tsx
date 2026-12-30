import { redirect } from "next/navigation";
import { getCurrentActor } from "@/modules/identity/http";
import { AppShell } from "@/components/app-shell";
import { SupervisorQueueView } from "@/components/supervisor-queue-view";

export default async function SupervisorQueuePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (actor.role !== "SUPERVISOR" && actor.role !== "SUPER_ADMIN") {
    redirect(`/${locale}/dashboard`);
  }

  return (
    <AppShell locale={locale} actor={actor}>
      <SupervisorQueueView isSuperAdmin={actor.role === "SUPER_ADMIN"} />
    </AppShell>
  );
}
