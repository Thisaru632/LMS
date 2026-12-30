import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listUsersMasked } from "@/modules/identity/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { UsersDirectoryTable } from "@/components/users-directory-table";

const PREVIEW_USERS = [
  {
    id: "preview-u1",
    lmsId: "LMS-000001",
    username: "lms000001",
    fullName: "[TEST ONLY] Call Center Agent",
    email: "agent.test@example.invalid",
    nicMasked: "******0001",
    role: "EMPLOYEE",
    status: "ACTIVE",
    hasPassword: true,
  },
  {
    id: "preview-u2",
    lmsId: "LMS-000002",
    username: "lms000002",
    fullName: "[TEST ONLY] Partner Coordinator",
    email: "partner.test@example.invalid",
    nicMasked: "******0002",
    role: "PARTNER_COORDINATOR",
    status: "ACTIVE",
    hasPassword: true,
  },
];

export default async function AdminUsersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!hasPermission(actor, "users:read")) {
    redirect(`/${locale}/dashboard`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const items = preview
    ? PREVIEW_USERS
    : (await listUsersMasked(actor, { limit: 100 })).items;

  return (
    <AppShell locale={locale} actor={actor}>
      <UsersDirectoryTable
        items={items}
        isSuperAdmin={actor.role === "SUPER_ADMIN"}
        currentUserId={actor.userId}
        preview={preview}
      />
    </AppShell>
  );
}
