import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, Download } from "lucide-react";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { getScopedManagementAnalytics } from "@/modules/reporting/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!hasPermission(actor, "reports:read")) redirect(`/${locale}/dashboard`);

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const data = preview
    ? {
        disclaimer:
          "LMS-recorded viewing time and exam scores reflect training activity only and do not represent workplace or sales performance.",
        completionRateDenominator: "completed / total scoped enrollments",
        summary: {
          totalEnrollments: 0,
          notStarted: 0,
          inProgress: 0,
          completed: 0,
          overdue: 0,
          pendingApproval: 0,
          completionRatePct: 0,
        },
        exams: {
          uniqueLearnersAttempted: 0,
          uniqueLearnersPassed: 0,
          totalAttempts: 0,
          attemptPassRatePct: 0,
          learnerPassRatePct: 0,
        },
      }
    : await getScopedManagementAnalytics(actor);

  const canExport = hasPermission(actor, "reports:export") && !preview;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-[var(--brand-accent)]" />
            <h1 className="text-xl font-bold text-[var(--brand-primary)]">
              Management Analytics & Reports
            </h1>
          </div>
          {canExport && (
            <div className="flex items-center gap-2">
              <Link
                href="/api/reports/export?format=xlsx"
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" />
                Excel (.xlsx)
              </Link>
              <Link
                href="/api/reports/export?format=pdf"
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold"
              >
                <Download className="h-4 w-4" />
                PDF
              </Link>
            </div>
          )}
        </div>

        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {data.disclaimer}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Assigned", value: data.summary.totalEnrollments },
            { label: "Not Started", value: data.summary.notStarted },
            { label: "In Progress", value: data.summary.inProgress },
            { label: "Completed", value: data.summary.completed },
            { label: "Overdue", value: data.summary.overdue },
            { label: "Completion %", value: `${data.summary.completionRatePct}%` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-4"
            >
              <p className="text-xs text-[var(--text-muted)]">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold text-[var(--brand-primary)]">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Denominator: {data.completionRateDenominator}. Unique MCQ learners attempted:{" "}
          <strong>{data.exams.uniqueLearnersAttempted}</strong> (passed:{" "}
          <strong>{data.exams.uniqueLearnersPassed}</strong>) · Total attempts:{" "}
          <strong>{data.exams.totalAttempts}</strong>. Routine reports exclude NIC, DOB, residential address, and profile photos.
        </p>
      </div>
    </AppShell>
  );
}
