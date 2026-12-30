import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentActor } from "@/modules/identity/http";
import {
  getTrainingModuleById,
  listModuleCourses,
} from "@/modules/content/training-modules";
import { AppShell } from "@/components/app-shell";
import { ModuleCoursesView } from "@/components/module-courses-view";

export default async function ModuleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; moduleId: string }>;
}) {
  const { locale, moduleId } = await params;
  const actor = await getCurrentActor();
  if (!actor) {
    redirect(`/${locale}/login`);
  }

  const mod = await getTrainingModuleById(moduleId);
  if (!mod) {
    notFound();
  }

  const courses = await listModuleCourses(moduleId);

  const isSi = locale === "si";
  const displayName = isSi ? mod.nameSi || mod.name : mod.name;
  const displayDesc = isSi
    ? mod.descriptionSi || mod.description
    : mod.description;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="space-y-6">
        <div>
          <Link
            href={`/${locale}/courses`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {isSi ? "මොඩියුල වෙත ආපසු" : "Back to Modules"}
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
          <span className="inline-flex items-center rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--brand-primary)]">
            {isSi ? `මොඩියුලය ${mod.moduleNumber}` : `Module ${mod.moduleNumber}`}
          </span>
          <h1 className="mt-2.5 text-xl font-bold text-[var(--brand-primary)]">
            {displayName}
          </h1>
          <p className="mt-1.5 whitespace-pre-line text-sm text-[var(--text-muted)]">
            {displayDesc}
          </p>
        </div>

        <ModuleCoursesView
          moduleId={mod.id}
          courses={courses}
          locale={locale as "en" | "si" | "ta"}
          isSuperAdmin={actor.role === "SUPER_ADMIN"}
        />
      </div>
    </AppShell>
  );
}
