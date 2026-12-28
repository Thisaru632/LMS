import { redirect } from "next/navigation";
import { Calendar as CalendarIcon, ExternalLink } from "lucide-react";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listTrainingEventsForActor } from "@/modules/notifications/service";
import { AppShell } from "@/components/app-shell";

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
  const events = preview ? [] : await listTrainingEventsForActor(actor);

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-6 w-6 text-[var(--brand-accent)]" />
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Training Calendar (Asia/Colombo)
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Scheduled live training sessions (company-authorized external meeting links only) and batch timelines.
        </p>

        {events.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
            No scheduled live sessions yet.
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {events.map((ev) => (
              <div
                key={ev._id!.toHexString()}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4"
              >
                <div>
                  <h2 className="font-bold">{ev.title.en}</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {new Date(ev.startAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    –{" "}
                    {new Date(ev.endAt).toLocaleTimeString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    · Class Language: {ev.liveClassLanguage.toUpperCase()}
                  </p>
                </div>
                {ev.meetingUrl && (
                  <a
                    href={ev.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-2 text-xs font-semibold text-white"
                  >
                    Join Session
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
