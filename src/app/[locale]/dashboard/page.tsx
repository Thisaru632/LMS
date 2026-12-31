import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listTrainingEventsForActor } from "@/modules/notifications/service";
import { listExamSchedules } from "@/modules/exams/schedule";
import { AppShell } from "@/components/app-shell";
import { DashboardCalendarSidebar } from "@/components/dashboard-calendar-sidebar";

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

  const showCalendarSidebar =
    actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN";

  let calendarExams: Array<{
    id: string;
    title: string;
    levelCode: string;
    startAt: string;
    endAt: string;
  }> = [];
  let calendarSessions: Array<{
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    meetingUrl?: string;
  }> = [];

  if (showCalendarSidebar) {
    const env = getEnv();
    const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
    if (!preview) {
      const [events, examSchedules] = await Promise.all([
        listTrainingEventsForActor(actor),
        listExamSchedules(),
      ]);
      calendarExams = examSchedules.map((ex) => ({
        id: ex.id,
        title: ex.title,
        levelCode: ex.levelCode,
        startAt: ex.startAt,
        endAt: ex.endAt,
      }));
      calendarSessions = events.map((ev) => ({
        id: ev._id!.toHexString(),
        title: ev.title.en,
        startAt: new Date(ev.startAt).toISOString(),
        endAt: new Date(ev.endAt).toISOString(),
        meetingUrl: ev.meetingUrl,
      }));
    }
  }

  return (
    <AppShell locale={locale} actor={actor}>
      {showCalendarSidebar ? (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1" />
          <DashboardCalendarSidebar
            locale={locale}
            exams={calendarExams}
            sessions={calendarSessions}
          />
        </div>
      ) : (
        <div />
      )}
    </AppShell>
  );
}
