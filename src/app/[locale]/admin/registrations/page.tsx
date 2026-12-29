import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listRegistrations } from "@/modules/identity/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { RegistrationRowActions } from "@/components/registration-actions";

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
    : (await listRegistrations(actor)).items;
  const canApprove = hasPermission(actor, "registrations:approve") && !preview;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[var(--brand-primary)]">
              Registration Approval Queue
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Applicant-selected type grants zero privileges until verified and assigned by Admin.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
            {items.length} record(s)
          </span>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <th className="py-2 pr-4">Applicant</th>
                <th className="py-2 pr-4">NIC (Masked)</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Requested Type</th>
                <th className="py-2 pr-4">Status</th>
                {canApprove && <th className="py-2">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 font-medium">{r.fullName}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{r.nicMasked}</td>
                  <td className="py-3 pr-4">{r.email}</td>
                  <td className="py-3 pr-4 text-xs">{r.requestedUserType}</td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {r.status}
                    </span>
                  </td>
                  {canApprove && (
                    <td className="py-3">
                      {r.status === "PENDING" ? (
                        <RegistrationRowActions
                          registrationId={r.id}
                          fullName={r.fullName}
                          requestedUserType={r.requestedUserType}
                        />
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">Reviewed</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={canApprove ? 6 : 5} className="py-8 text-center text-[var(--text-muted)]">
                    No pending registrations.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
