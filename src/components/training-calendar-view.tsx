"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Plus,
  Video,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CalendarExamItem {
  id: string;
  title: string;
  levelCode: string;
  mcqCount: number;
  essayCount: number;
  startAt: string;
  endAt: string;
}

export interface CalendarSessionItem {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  meetingUrl?: string;
  liveClassLanguage: string;
}

function toColomboDateKey(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function toGoogleCalendarUrl(params: {
  title: string;
  startIso: string;
  endIso: string;
  details?: string;
  location?: string;
}): string {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const qs = new URLSearchParams({
    action: "TEMPLATE",
    text: params.title,
    dates: `${fmt(params.startIso)}/${fmt(params.endIso)}`,
    ctz: "Asia/Colombo",
    ...(params.details ? { details: params.details } : {}),
    ...(params.location ? { location: params.location } : {}),
  });
  return `https://calendar.google.com/calendar/render?${qs.toString()}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TrainingCalendarView({
  exams,
  sessions,
  canManage,
}: {
  exams: CalendarExamItem[];
  sessions: CalendarSessionItem[];
  canManage: boolean;
}) {
  const router = useRouter();
  const todayKey = useMemo(() => toColomboDateKey(new Date().toISOString()), []);
  const [viewYear, setViewYear] = useState(() => Number(todayKey.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(todayKey.slice(5, 7)) - 1); // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  // Add Live Session modal state
  const [addOpen, setAddOpen] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [liveClassLanguage, setLiveClassLanguage] = useState<"en" | "si" | "ta">("si");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function onCreateSession(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!startLocal || !endLocal) {
      setFormError("Please choose start and end date/time.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: { en: sessionTitle.trim() },
          startAt: new Date(startLocal).toISOString(),
          endAt: new Date(endLocal).toISOString(),
          liveClassLanguage,
          ...(meetingUrl.trim() ? { meetingUrl: meetingUrl.trim() } : {}),
          departmentIds: [],
          partnerGroupIds: [],
          batchIds: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Failed to create live session.");
        return;
      }
      setAddOpen(false);
      setSessionTitle("");
      setStartLocal("");
      setEndLocal("");
      setMeetingUrl("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const examsByDate = useMemo(() => {
    const map = new Map<string, CalendarExamItem[]>();
    for (const ex of exams) {
      const k = toColomboDateKey(ex.startAt);
      const list = map.get(k) ?? [];
      list.push(ex);
      map.set(k, list);
    }
    return map;
  }, [exams]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, CalendarSessionItem[]>();
    for (const s of sessions) {
      const k = toColomboDateKey(s.startAt);
      const list = map.get(k) ?? [];
      list.push(s);
      map.set(k, list);
    }
    return map;
  }, [sessions]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ day: d, dateKey: `${viewYear}-${mm}-${dd}` });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, dateKey: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    setViewYear(Number(todayKey.slice(0, 4)));
    setViewMonth(Number(todayKey.slice(5, 7)) - 1);
    setSelectedDateKey(null);
  }

  const visibleExams = selectedDateKey
    ? examsByDate.get(selectedDateKey) ?? []
    : exams;
  const visibleSessions = selectedDateKey
    ? sessionsByDate.get(selectedDateKey) ?? []
    : sessions;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Large Monthly Calendar Grid */}
      <section className="lg:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-[var(--brand-accent)]" />
            <h1 className="text-lg font-bold text-[var(--brand-primary)]">
              {monthLabel}
            </h1>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
              Asia/Colombo
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={prevMonth} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={goToday}>
              Today
            </Button>
            <Button size="sm" variant="outline" onClick={nextMonth} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-[var(--text-muted)]">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1.5">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="mt-1 grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateKey) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[84px] rounded-lg bg-slate-50/50 border border-transparent"
                />
              );
            }

            const dayExams = examsByDate.get(cell.dateKey) ?? [];
            const daySessions = sessionsByDate.get(cell.dateKey) ?? [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() =>
                  setSelectedDateKey(isSelected ? null : cell.dateKey)
                }
                className={`flex min-h-[84px] flex-col items-stretch rounded-lg border p-1.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[var(--brand-primary)] bg-[var(--brand-accent-soft)]/50 ring-1 ring-[var(--brand-primary)]"
                    : isToday
                      ? "border-[var(--brand-accent)] bg-emerald-50/40"
                      : "border-[var(--border-subtle)] bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      isToday
                        ? "bg-[var(--brand-primary)] text-white"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayExams.length + daySessions.length > 0 && (
                    <span className="text-[9px] font-semibold text-[var(--brand-accent)]">
                      {dayExams.length + daySessions.length}
                    </span>
                  )}
                </div>

                {/* Date Cell Labels */}
                <div className="mt-1 space-y-1 overflow-hidden">
                  {dayExams.slice(0, 2).map((ex) => (
                    <div
                      key={ex.id}
                      title={`${ex.levelCode}: ${ex.title}`}
                      className="truncate rounded bg-[var(--brand-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    >
                      {ex.levelCode} · {ex.title}
                    </div>
                  ))}
                  {daySessions.slice(0, 1).map((s) => (
                    <div
                      key={s.id}
                      title={s.title}
                      className="truncate rounded bg-[var(--brand-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    >
                      Live · {s.title}
                    </div>
                  ))}
                  {dayExams.length + daySessions.length > 3 && (
                    <div className="text-[9px] font-medium text-[var(--text-muted)]">
                      +{dayExams.length + daySessions.length - 3} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: Scheduled Exams & Live Sessions Panel */}
      <aside className="lg:col-span-4 space-y-4">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[var(--brand-accent)]" />
              <h2 className="text-sm font-bold text-[var(--brand-primary)]">
                Scheduled Exams ({visibleExams.length})
              </h2>
            </div>
            {selectedDateKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
              >
                Show All
              </button>
            )}
          </div>

          {selectedDateKey && (
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              Filtered by date: <strong className="font-mono">{selectedDateKey}</strong>
            </p>
          )}

          {visibleExams.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
              {selectedDateKey
                ? "No exams scheduled on this date."
                : "No exams scheduled yet."}
            </div>
          ) : (
            <div className="mt-3 space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
              {visibleExams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[var(--brand-primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                      {ex.levelCode}
                    </span>
                    {ex.mcqCount > 0 && (
                      <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-primary)]">
                        MCQ ({ex.mcqCount})
                      </span>
                    )}
                    {ex.essayCount > 0 && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Essay ({ex.essayCount})
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 font-bold text-sm text-[var(--text-primary)]">
                    {ex.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {new Date(ex.startAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    –{" "}
                    {new Date(ex.endAt).toLocaleTimeString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}
                  </p>
                  <a
                    href={toGoogleCalendarUrl({
                      title: `[SENU Exam - ${ex.levelCode}] ${ex.title}`,
                      startIso: ex.startAt,
                      endIso: ex.endAt,
                      details: `SENU Training Academy Scheduled Exam (${ex.levelCode})`,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    <CalendarPlus className="h-3 w-3" />
                    Add to Google Calendar
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--brand-primary)]">
              Live Training Sessions ({visibleSessions.length})
            </h2>
            {canManage && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Session
              </Button>
            )}
          </div>
          {visibleSessions.length === 0 ? (
            <p className="mt-2.5 text-xs text-[var(--text-muted)]">
              No live sessions scheduled.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {visibleSessions.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <p className="font-bold text-[var(--text-primary)]">{ev.title}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {new Date(ev.startAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    · {ev.liveClassLanguage.toUpperCase()}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {ev.meetingUrl && (
                      <a
                        href={ev.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[var(--brand-accent)] hover:underline"
                      >
                        <Video className="h-3 w-3" />
                        Join Meet <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <a
                      href={toGoogleCalendarUrl({
                        title: `[SENU Live Training] ${ev.title}`,
                        startIso: ev.startAt,
                        endIso: ev.endAt,
                        details: ev.meetingUrl
                          ? `Join link: ${ev.meetingUrl}`
                          : "SENU Training Academy Live Session",
                        location: ev.meetingUrl,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      <CalendarPlus className="h-3 w-3" />
                      Google Calendar
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </aside>

      {/* Add Live Training Session Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-base font-bold text-[var(--brand-primary)]">
                Add Live Training Session
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={onCreateSession} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold">Session Title *</label>
                <input
                  required
                  placeholder="e.g. Call Center Live Q&A"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Start Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={startLocal}
                    onChange={(e) => setStartLocal(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">End Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={endLocal}
                    onChange={(e) => setEndLocal(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">Class Language *</label>
                <select
                  value={liveClassLanguage}
                  onChange={(e) =>
                    setLiveClassLanguage(e.target.value as "en" | "si" | "ta")
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                >
                  <option value="si">Sinhala (සිංහල)</option>
                  <option value="en">English</option>
                  <option value="ta">Tamil (தமிழ்)</option>
                </select>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[var(--brand-primary)]">
                    Google Meet / Zoom Link (HTTPS)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const w = 860;
                      const h = 680;
                      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
                      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
                      window.open(
                        "https://meet.google.com/",
                        "senuInstantMeetPopup",
                        `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[var(--brand-accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
                  >
                    <Video className="h-3 w-3" />
                    Get Meet Link for Later
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
                <p className="text-[10px] text-[var(--text-muted)]">
                  In Google Meet, click &ldquo;New meeting&rdquo; → &ldquo;Create a meeting for later&rdquo; to copy the link without starting the call.
                </p>
                <input
                  type="url"
                  placeholder="https://meet.google.com/xxx-xxxx-xxx"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving..." : "Save Live Session"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
