import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listRegistrations } from "@/modules/identity/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { RegistrationsQueueView } from "@/components/registrations-queue-view";

const PREVIEW_REGISTRATIONS = [
  {
    id: "preview-reg-1",
    fullName: "[TEST ONLY] Kasun Perera",
    nicMasked: "******456V",
    email: "kasun.test@example.invalid",
    mobile: "+94770000101",
    requestedUserType: "EMPLOYEE" as const,
    status: "PENDING" as const,
  },
  {
    id: "preview-reg-2",
    fullName: "[TEST ONLY] Nimali Silva",
    nicMasked: "********7890",
    email: "nimali.test@example.invalid",
    mobile: "+94770000102",
    requestedUserType: "PARTNER_COORDINATOR" as const,
    status: "PENDING" as const,
  },
];

export default async function AdminRegistrationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!hasPermission(actor, "registrations:read")) {
    redirect(`/${locale}/dashboard`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const items = preview
    ? PREVIEW_REGISTRATIONS
    : (await listRegistrations(actor, { limit: 100 })).items;
  const canApprove = hasPermission(actor, "registrations:approve") && !preview;

  return (
    <AppShell locale={locale} actor={actor}>
      <RegistrationsQueueView items={items} canApprove={canApprove} />
    </AppShell>
  );
}
