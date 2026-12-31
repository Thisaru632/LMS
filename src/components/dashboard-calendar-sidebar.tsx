"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Video,
  ExternalLink,
  ArrowRight,
} from "lucide-react";

export interface MiniCalendarExam {
  id: string;
  title: string;
  levelCode: string;
  startAt: string;
  endAt: string;
}

export interface MiniCalendarSession {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  meetingUrl?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toDateKeyColombo(iso: string): string {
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

function formatColomboShort(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function DashboardCalendarSidebar({
  locale,
  exams,
  sessions,
}: {
  locale: string;
  exams: MiniCalendarExam[];
  sessions: MiniCalendarSession[];
}) {
  const isSi = locale === "si";
  const todayKey = useMemo(() => toDateKeyColombo(new Date().toISOString()), []);
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = todayKey.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const examDates = useMemo(() => {
    const set = new Set<string>();
    exams.forEach((e) => set.add(toDateKeyColombo(e.startAt)));
    return set;
  }, [exams]);

  const sessionDates = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => set.add(toDateKeyColombo(s.startAt)));
    return set;
  }, [sessions]);

  const monthLabel = new Date(viewDate.year, viewDate.month, 1).toLocaleString(
    "en-US",
    { month: "long", year: "numeric" }
  );

  const firstWeekday = new Date(viewDate.year, viewDate.month, 1).getDay();
  const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function prevMonth() {
    setViewDate((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  }

  function nextMonth() {
    setViewDate((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  }

  const visibleExams = selectedDay
    ? exams.filter((e) => toDateKeyColombo(e.startAt) === selectedDay)
    : exams.slice(0, 5);

  const visibleSessions = selectedDay
    ? sessions.filter((s) => toDateKeyColombo(s.startAt) === selectedDay)
    : sessions.slice(0, 5);

  return (
    <aside
      aria-label="Training Calendar"
      className="w-full shrink-0 space-y-4 lg:w-80 xl:w-[340px]"
    >
      {/* Mini Monthly Calendar Card */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarIcon
              className="h-4 w-4 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-xs font-bold text-[var(--brand-primary)]">
              {monthLabel}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-[var(--brand-primary)] cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const [y, m] = todayKey.split("-").map(Number);
                setViewDate({ year: y, month: m - 1 });
                setSelectedDay(null);
              }}
              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[var(--brand-primary)] hover:bg-slate-100 cursor-pointer"
            >
              {isSi ? "අද" : "Today"}
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-[var(--brand-primary)] cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[var(--text-muted)]">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-0.5">
              {w}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1 text-center">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="h-8" />;
            const key = `${viewDate.year}-${String(viewDate.month + 1).padStart(
              2,
              "0"
            )}-${String(day).padStart(2, "0")}`;
            const isToday = key === todayKey;
            const isSelected = key === selectedDay;
            const hasExam = examDates.has(key);
            const hasSession = sessionDates.has(key);

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : key)}
                className={`relative flex h-8 flex-col items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[var(--brand-accent)] font-bold text-white"
                    : isToday
                      ? "bg-[var(--brand-primary)] font-bold text-white"
                      : "text-[var(--text-primary)] hover:bg-slate-100"
                }`}
              >
                <span className="leading-none">{day}</span>
                {(hasExam || hasSession) && (
                  <span className="mt-0.5 flex items-center gap-0.5">
                    {hasExam && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isSelected || isToday ? "bg-amber-200" : "bg-amber-500"
                        }`}
                      />
                    )}
                    {hasSession && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isSelected || isToday ? "bg-emerald-200" : "bg-emerald-500"
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              {isSi ? "විභාග" : "Exams"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {isSi ? "සැසි" : "Live Sessions"}
            </span>
          </div>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
            >
              {isSi ? "සියල්ල" : "Show all"}
            </button>
          )}
        </div>
      </div>

      {/* Scheduled Exams List */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
            <ClipboardCheck className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>{isSi ? "විභාග කාලසටහන" : "Scheduled Exams"}</span>
          </h3>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
            {visibleExams.length}
          </span>
        </div>

        {visibleExams.length === 0 ? (
          <p className="mt-3 text-center text-xs text-[var(--text-muted)] py-2">
            {isSi ? "විභාග කාලසටහන් නැත." : "No scheduled exams."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {visibleExams.map((ex) => (
              <li
                key={ex.id}
                className="rounded-xl border border-amber-100 bg-amber-50/50 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {ex.title}
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                    {ex.levelCode}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {formatColomboShort(ex.startAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Live Training Sessions List */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
            <Video className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>{isSi ? "සජීවී පුහුණු සැසි" : "Live Training Sessions"}</span>
          </h3>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
            {visibleSessions.length}
          </span>
        </div>

        {visibleSessions.length === 0 ? (
          <p className="mt-3 text-center text-xs text-[var(--text-muted)] py-2">
            {isSi ? "සජීවී සැසි කාලසටහන් නැත." : "No live sessions scheduled."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {visibleSessions.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5"
              >
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {s.title}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {formatColomboShort(s.startAt)}
                </p>
                {s.meetingUrl && (
                  <a
                    href={s.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    <span>{isSi ? "සැසියට එක්වන්න" : "Join Meeting"}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Link to Full Calendar */}
      <Link
        href={`/${locale}/calendar`}
        className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--brand-primary)] shadow-xs hover:bg-slate-50 transition-colors"
      >
        <span>{isSi ? "සම්පූර්ණ දින දර්ශනය බලන්න" : "View Full Calendar"}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </aside>
  );
}
