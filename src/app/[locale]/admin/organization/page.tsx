import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import {
  listOrgEntities,
  listSupervisorDelegations,
} from "@/modules/organization/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { AddEmployeeLevelForm } from "@/components/org-level-manager";

export default async function AdminOrganizationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!hasPermission(actor, "org:read")) {
    redirect(`/${locale}/dashboard`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;

  const departments = preview
    ? [
        {
          id: "d1",
          code: "CALL_CENTER",
          name: { en: "Call Center", si: "ඇමතුම් මධ්‍යස්ථානය", ta: "அழைப்பு மையம்" },
          active: true,
        },
      ]
    : await listOrgEntities(actor, "departments");

  const partnerGroups = preview
    ? [
        {
          id: "p1",
          code: "PARTNER_PROG",
          name: {
            en: "Partner Programme Booking Coordinators",
            si: "හවුල්කාර වැඩසටහන් වෙන්කිරීම් සම්බන්ධීකාරකවරු",
          },
          active: true,
        },
      ]
    : await listOrgEntities(actor, "partnerGroups");

  const delegations = preview ? [] : await listSupervisorDelegations(actor);
  const employeeLevels = preview
    ? [
        { id: "l1", code: "LEVEL_1", name: { en: "Level 1", si: "මට්ටම 1" }, active: true },
        { id: "l2", code: "LEVEL_2", name: { en: "Level 2", si: "මට්ටම 2" }, active: true },
      ]
    : await listOrgEntities(actor, "employeeLevels");
  const canManageOrg = hasPermission(actor, "org:manage") && !preview;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
          <h1 className="text-lg font-bold text-[var(--brand-primary)]">
            Configurable Departments
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Future departments (Operations/Dispatch, Finance, HR, Drivers) are added by configuration without code changes.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {departments.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2"
              >
                <span className="font-medium">{d.name.en}</span>
                <span className="font-mono text-xs text-[var(--text-muted)]">{d.code}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-[var(--brand-primary)]">
            Partner Groups & Temporary Delegations
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            {partnerGroups.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2"
              >
                <span className="font-medium">{p.name.en}</span>
                <span className="font-mono text-xs text-[var(--text-muted)]">{p.code}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            Active supervisor delegations recorded: <strong>{delegations.length}</strong>
          </p>
        </section>

        <section className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-[var(--brand-primary)]">
            Configurable Employee Levels (Level 1, Level 2, Level 3+)
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Add as many levels as needed here — they automatically appear in the Add / Edit Course level dropdown.
          </p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {employeeLevels.map((lvl) => (
              <li
                key={lvl.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2"
              >
                <span className="font-medium">
                  {lvl.name.en}
                  {lvl.name.si ? ` (${lvl.name.si})` : ""}
                </span>
                <span className="font-mono text-xs text-[var(--text-muted)]">{lvl.code}</span>
              </li>
            ))}
            {employeeLevels.length === 0 && (
              <li className="text-xs text-[var(--text-muted)]">
                No custom levels added yet (Courses form defaults to Level 1 &amp; Level 2 until you add levels here).
              </li>
            )}
          </ul>
          {canManageOrg && <AddEmployeeLevelForm />}
        </section>
      </div>
    </AppShell>
  );
}
