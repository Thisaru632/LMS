import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listTrainingEventsForActor } from "@/modules/notifications/service";
import { listExamSchedules } from "@/modules/exams/schedule";
import { hasPermission } from "@/modules/rbac/guard";
import { AppShell } from "@/components/app-shell";
import { TrainingCalendarView } from "@/components/training-calendar-view";

export default async function CalendarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const [events, examSchedules] = preview
    ? [[], []]
    : await Promise.all([
        listTrainingEventsForActor(actor),
        listExamSchedules(),
      ]);

  const calendarExams = examSchedules.map((ex) => ({
    id: ex.id,
    title: ex.title,
    levelCode: ex.levelCode,
    mcqCount: ex.mcqBankIds.length,
    essayCount: ex.essayBankIds.length,
    startAt: ex.startAt,
    endAt: ex.endAt,
  }));

  const calendarSessions = events.map((ev) => ({
    id: ev._id!.toHexString(),
    title: ev.title.en,
    startAt: new Date(ev.startAt).toISOString(),
    endAt: new Date(ev.endAt).toISOString(),
    meetingUrl: ev.meetingUrl,
    liveClassLanguage: ev.liveClassLanguage,
  }));

  const canManage = hasPermission(actor, "courses:manage") && !preview;

  return (
    <AppShell locale={locale} actor={actor}>
      <TrainingCalendarView
        exams={calendarExams}
        sessions={calendarSessions}
        canManage={canManage}
      />
    </AppShell>
  );
}
