import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentActor } from "@/modules/identity/http";
import { listCourses } from "@/modules/content/service";
import { AppShell } from "@/components/app-shell";

export default async function CoursesPage({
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
  const { items } = await listCourses(actor);
  const locKey = locale as "en" | "si" | "ta";

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">
          {t("dashboard.coursesTitle")}
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-10 text-center text-sm text-[var(--text-muted)]">
          {t("dashboard.emptyState")}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((course) => {
            const localizedTitle = course.title[locKey] ?? course.title.en;
            const localizedDesc = course.description[locKey] ?? course.description.en;
            const missingTranslation = !course.title[locKey];

            return (
              <article
                key={course.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[var(--brand-primary)]">
                      {course.code}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                      {course.status}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-[var(--text-primary)]">
                    {localizedTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {localizedDesc}
                  </p>
                  {missingTranslation && (
                    <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
                      Translation pending company approval — showing English.
                    </p>
                  )}
                </div>
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)] flex items-center justify-between">
                  <span>Video ≥ {course.gatesConfig.minVideoCoveragePct}%</span>
                  <span>MCQ ≥ {course.gatesConfig.mcqPassMarkPct}%</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
