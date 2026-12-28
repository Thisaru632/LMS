import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listUsersMasked } from "@/modules/identity/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";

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
  const items =
    isDevPreviewNoDb() && !env.MONGODB_URI
      ? PREVIEW_USERS
      : (await listUsersMasked(actor)).items;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[var(--brand-primary)]">
              Users Directory (Masked PII)
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Sensitive PII (full NIC, DOB, address) is encrypted at rest and masked in routine views.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
            {items.length} user(s)
          </span>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <th className="py-2 pr-4">LMS ID</th>
                <th className="py-2 pr-4">Username</th>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">NIC</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold">{u.lmsId}</td>
                  <td className="py-3 pr-4 font-mono text-xs">@{u.username}</td>
                  <td className="py-3 pr-4 font-medium">{u.fullName}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{u.nicMasked}</td>
                  <td className="py-3 pr-4 text-xs">{u.role}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {u.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
