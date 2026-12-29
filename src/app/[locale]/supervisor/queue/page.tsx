import { redirect } from "next/navigation";
import { ClipboardCheck } from "lucide-react";
import { getCurrentActor } from "@/modules/identity/http";
import { AppShell } from "@/components/app-shell";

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
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-[var(--brand-accent)]" />
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Supervisor Practical & Final Approval Queue
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Scoped strictly to your assigned departments, teams, partner groups, and active non-expired temporary delegations. Final approval is server-blocked until Video ≥ 90%, MCQ Pass, and Practical Pass are satisfied.
        </p>
        <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
          No pending practical evaluations or Gate 4 approvals in your current scope.
        </div>
      </div>
    </AppShell>
  );
}
