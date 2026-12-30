import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listCourses } from "@/modules/content/service";
import { listOrgEntities } from "@/modules/organization/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { type LevelOption } from "@/components/course-manager";
import { CoursesTabbedView } from "@/components/courses-tabbed-view";

const DEFAULT_LEVEL_OPTIONS: LevelOption[] = [
  { code: "LEVEL_1", name: { en: "Level 1", si: "මට්ටම 1" } },
  { code: "LEVEL_2", name: { en: "Level 2", si: "මට්ටම 2" } },
];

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
  let levelOptions: LevelOption[] = DEFAULT_LEVEL_OPTIONS;
  if (!preview && hasPermission(actor, "org:read")) {
    const dbLevels = await listOrgEntities(actor, "employeeLevels");
    const activeLevels = dbLevels
      .filter((l) => l.active)
      .map((l) => ({ code: l.code, name: l.name }));
    if (activeLevels.length > 0) {
      levelOptions = activeLevels;
    }
  }

  return (
    <AppShell locale={locale} actor={actor}>
      <CoursesTabbedView
        pageTitle={t("dashboard.coursesTitle")}
        courses={items}
        locale={locKey}
        canManage={canManage}
        isSuperAdmin={actor.role === "SUPER_ADMIN"}
        preview={preview}
        levels={levelOptions}
        emptyLabel={t("dashboard.emptyState")}
      />
    </AppShell>
  );
}
