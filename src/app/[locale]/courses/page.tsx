import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listCourses } from "@/modules/content/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import {
  AddCourseButton,
  CourseLifecycleButtons,
} from "@/components/course-manager";

const DEV_PREVIEW_COURSES = [
  {
    id: "preview-1",
    code: "TEST-CC-001",
    status: "PUBLISHED" as const,
    title: {
      en: "[TEST ONLY] Call Center Orientation Shell",
      si: "[TEST ONLY] ඇමතුම් මධ්‍යස්ථාන හඳුන්වාදීම",
      ta: "[TEST ONLY] அழைப்பு மைய அறிமுகம்",
    },
    description: {
      en: "Synthetic placeholder course shell awaiting Senu-approved training materials.",
      si: "සෙනු අනුමත පුහුණු ද්‍රව්‍ය සඳහා වෙන්කළ ආදර්ශ පාඨමාලාවකි.",
      ta: "செனு அங்கீகரித்த பயிற்சிப் பொருட்களுக்கான மாதிரி பாடநெறி.",
    },
    gatesConfig: { minVideoCoveragePct: 90, mcqPassMarkPct: 75 },
  },
  {
    id: "preview-2",
    code: "TEST-PP-001",
    status: "DRAFT" as const,
    title: {
      en: "[TEST ONLY] Partner Programme Coordinator Basics",
      si: "[TEST ONLY] හවුල්කාර වැඩසටහන් සම්බන්ධීකාරක මූලික පුහුණුව",
    },
    description: {
      en: "Placeholder shell demonstrating missing-translation indicator in Tamil.",
      si: "දෙමළ පරිවර්තනය අපේක්ෂිත බව පෙන්වන ආදර්ශ පාඨමාලාවකි.",
    },
    gatesConfig: { minVideoCoveragePct: 90, mcqPassMarkPct: 70 },
  },
];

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
  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const items = preview
    ? DEV_PREVIEW_COURSES
    : (await listCourses(actor)).items;
  const locKey = locale as "en" | "si" | "ta";

  const canManage = hasPermission(actor, "courses:manage");

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">
          {t("dashboard.coursesTitle")}
        </h1>
        {canManage && <AddCourseButton />}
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
                {canManage && !preview && (
                  <CourseLifecycleButtons
                    courseId={course.id}
                    status={course.status}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
