import { redirect } from "next/navigation";
import { getCurrentActor } from "@/modules/identity/http";
import { AppShell } from "@/components/app-shell";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">My Profile</h1>
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-medium text-[var(--text-muted)]">Full Name</dt>
            <dd className="mt-1 font-semibold">{actor.fullName}</dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-medium text-[var(--text-muted)]">LMS ID</dt>
            <dd className="mt-1 font-mono font-semibold">{actor.lmsId}</dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-medium text-[var(--text-muted)]">Username</dt>
            <dd className="mt-1 font-mono">@{actor.username}</dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-medium text-[var(--text-muted)]">Role</dt>
            <dd className="mt-1 font-semibold">{actor.role}</dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
            <dt className="text-xs font-medium text-[var(--text-muted)]">Email</dt>
            <dd className="mt-1">{actor.email}</dd>
          </div>
        </dl>
      </div>
    </AppShell>
  );
}
