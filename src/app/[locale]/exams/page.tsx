import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listOrgEntities } from "@/modules/organization/service";
import { listQuestionBanksSummary } from "@/modules/exams/service";
import {
  listActiveEssayBanks,
  listEssaySubmissionsForActor,
} from "@/modules/exams/essay";
import { listExamSchedules } from "@/modules/exams/schedule";
import { listLearnerEnrollments } from "@/modules/assignments/service";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { ExamsTabbedShell } from "@/components/exams-tabbed-shell";
import type { ExamLevelOption } from "@/components/exam-center";

const DEFAULT_EXAM_LEVELS: ExamLevelOption[] = [
  { code: "LEVEL_1", name: { en: "Level 1", si: "මට්ටම 1" } },
  { code: "LEVEL_2", name: { en: "Level 2", si: "මට්ටම 2" } },
];

export default async function ExamsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const canManage = hasPermission(actor, "courses:manage");
  const isReviewer =
    canManage || actor.role === "SUPERVISOR" || actor.role === "SUPER_ADMIN";

  let levels: ExamLevelOption[] = DEFAULT_EXAM_LEVELS;
  if (!preview && hasPermission(actor, "org:read")) {
    const dbLevels = await listOrgEntities(actor, "employeeLevels");
    const active = dbLevels
      .filter((l) => l.active)
      .map((l) => ({ code: l.code, name: l.name }));
    if (active.length > 0) levels = active;
  }

  const mcqBanks = canManage && !preview ? await listQuestionBanksSummary(actor) : [];
  const essayBanks = !preview ? await listActiveEssayBanks() : [];
  const essaySubmissions = !preview ? await listEssaySubmissionsForActor(actor) : [];
  const schedules = !preview ? await listExamSchedules() : [];
  const enrollments = !preview
    ? (await listLearnerEnrollments(actor)).map((e) => ({
        id: e.id,
        courseCode: e.courseCode,
        status: e.status,
        videoPassed: e.gateStatus.videoPassed,
        mcqPassed: e.gateStatus.mcqPassed,
      }))
    : [];

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="mb-4 flex items-center gap-2">
        <ClipboardList className="h-6 w-6 text-[var(--brand-accent)]" />
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">
          Examinations (MCQ &amp; Essay)
        </h1>
      </div>

      <ExamsTabbedShell
        canManage={canManage}
        isReviewer={isReviewer}
        levels={levels}
        mcqBanks={mcqBanks}
        enrollments={enrollments}
        essayBanks={essayBanks}
        essaySubmissions={essaySubmissions}
        schedules={schedules}
      />
    </AppShell>
  );
}
