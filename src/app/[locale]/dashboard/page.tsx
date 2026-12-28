import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, ClipboardCheck, Shield, Video } from "lucide-react";
import { getCurrentActor } from "@/modules/identity/http";
import { AppShell } from "@/components/app-shell";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) {
    redirect(`/${locale}/login`);
  }

  const t = await getTranslations({ locale });

  const gates = [
    { label: t("dashboard.gate1"), icon: Video },
    { label: t("dashboard.gate2"), icon: ClipboardCheck },
    { label: t("dashboard.gate3"), icon: CheckCircle2 },
    { label: t("dashboard.gate4"), icon: Shield },
  ];

  return (
    <AppShell locale={locale} actor={actor}>
      <section className="rounded-2xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-accent)] p-6 text-white shadow-sm">
        <p className="text-sm opacity-90">{t("dashboard.welcome")}</p>
        <h1 className="mt-1 text-2xl font-bold">{actor.fullName}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-white/20 px-3 py-1 font-semibold">
            {t("dashboard.roleBadge")}: {actor.role}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-1 font-semibold">
            {t("dashboard.lmsIdLabel")}: {actor.lmsId}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-1">
            @{actor.username}
          </span>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-[var(--brand-primary)]">
          {t("dashboard.fourGatesTitle")}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {gates.map((g, idx) => {
            const Icon = g.icon;
            return (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-4"
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" />
                <span className="text-sm font-medium">{g.label}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-[var(--text-muted)]">
          {t("dashboard.phaseNotice")}
        </p>
      </section>
    </AppShell>
  );
}
