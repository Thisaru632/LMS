import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listAuditLogs } from "@/modules/audit/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!hasPermission(actor, "audit:read")) {
    redirect(`/${locale}/dashboard`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const items = preview
    ? [
        {
          action: "system.preview_mode",
          actorRole: "SUPER_ADMIN",
          resourceType: "system",
          resourceId: "local-dev",
          eventHash: "preview-hash-chain-demo",
          createdAt: new Date(),
        },
      ]
    : (await listAuditLogs({ limit: 50 })).items;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">
          Append-Only Audit Trail
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Hash-chained critical security, approval, delegation, and content lifecycle events.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <th className="py-2 pr-4">Timestamp (UTC)</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Actor Role</th>
                <th className="py-2 pr-4">Resource</th>
                <th className="py-2">Event Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((a, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    {new Date(a.createdAt).toISOString()}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold">{a.action}</td>
                  <td className="py-2.5 pr-4 text-xs">{a.actorRole}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    {a.resourceType}:{a.resourceId}
                  </td>
                  <td className="py-2.5 font-mono text-xs text-[var(--text-muted)]">
                    {a.eventHash.slice(0, 14)}…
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
