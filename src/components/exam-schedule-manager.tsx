"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExamLevelOption, QuestionBankSummary } from "./exam-center";
import type { EssayBankItem } from "./essay-exam-center";

export interface ExamScheduleItem {
  id: string;
  title: string;
  levelCode: string;
  mcqBankIds: string[];
  essayBankIds: string[];
  startAt: string;
  endAt: string;
}

function MultiSelectDropdown({
  label,
  options,
  selectedIds,
  onChange,
  emptyText,
}: {
  label: string;
  options: Array<{ id: string; text: string }>;
  selectedIds: string[];
  onChange: (next: string[]) => void;
  emptyText: string;
}) {
  const [open, setOpen] = useState(false);

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  return (
    <div className="relative">
      <label className="block text-xs font-semibold">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-1 flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-left text-sm cursor-pointer hover:bg-slate-50"
      >
        <span className="truncate">
          {selectedIds.length === 0
            ? "Select one or more..."
            : `${selectedIds.length} selected`}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 shadow-lg">
          {options.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
              {emptyText}
            </p>
          ) : (
            options.map((opt) => {
              const checked = selectedIds.includes(opt.id);
              return (
                <label
                  key={opt.id}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-slate-100 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(opt.id)}
                    className="h-3.5 w-3.5 rounded accent-[var(--brand-primary)]"
                  />
                  <span className="truncate">{opt.text}</span>
                </label>
              );
            })
          )}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {selectedIds.map((id) => {
            const match = options.find((o) => o.id === id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-primary)]"
              >
                {match?.text ?? id}
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  className="ml-0.5 hover:text-red-600 cursor-pointer"
                  aria-label="Remove"
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ExamScheduleManager({
  levels,
  mcqBanks,
  essayBanks,
  schedules,
}: {
  levels: ExamLevelOption[];
  mcqBanks: QuestionBankSummary[];
  essayBanks: EssayBankItem[];
  schedules: ExamScheduleItem[];
}) {
  const router = useRouter();
  const [levelCode, setLevelCode] = useState(levels[0]?.code ?? "LEVEL_1");
  const [title, setTitle] = useState("");
  const [mcqBankIds, setMcqBankIds] = useState<string[]>([]);
  const [essayBankIds, setEssayBankIds] = useState<string[]>([]);
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filteredMcq = mcqBanks.filter(
    (b) => !b.levelCode || b.levelCode === levelCode
  );
  const filteredEssay = essayBanks.filter(
    (b) => !b.levelCode || b.levelCode === levelCode
  );

  async function onSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (mcqBankIds.length === 0 && essayBankIds.length === 0) {
      setError("Please select at least one MCQ bundle or Essay paper.");
      return;
    }
    if (!startLocal || !endLocal) {
      setError("Please choose both start and end date/time.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/exams/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          levelCode,
          mcqBankIds,
          essayBankIds,
          startAt: new Date(startLocal).toISOString(),
          endAt: new Date(endLocal).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to schedule exam.");
        return;
      }
      setSuccess("Exam scheduled and added to the Training Calendar!");
      setTitle("");
      setMcqBankIds([]);
      setEssayBankIds([]);
      setStartLocal("");
      setEndLocal("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete this scheduled exam from the calendar?")) return;
    setBusy(true);
    try {
      await fetch(`/api/exams/schedules/${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <CalendarPlus className="h-5 w-5 text-[var(--brand-accent)]" />
          <h2 className="text-base font-bold text-[var(--brand-primary)]">
            Schedule Level Exam (Appears on Calendar)
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Select an Employee Level (e.g. Level 1 or Level 2), select one or more MCQ bundles and/or Essay papers, and set the exam date &amp; time.
        </p>

        {error && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {success}
          </div>
        )}

        <form onSubmit={onSchedule} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold">Employee Level *</label>
            <select
              value={levelCode}
              onChange={(e) => {
                setLevelCode(e.target.value);
                setMcqBankIds([]);
                setEssayBankIds([]);
              }}
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              {levels.map((lvl) => (
                <option key={lvl.code} value={lvl.code}>
                  {lvl.name.en} ({lvl.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold">Exam Title *</label>
            <input
              required
              placeholder="e.g. Level 1 Final Assessment"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
          </div>

          <MultiSelectDropdown
            label="MCQ Question Bundles (Optional — Multi-select)"
            options={filteredMcq.map((b) => ({
              id: b.id,
              text: `${b.levelCode ?? "MCQ"} v${b.versionNumber} (${b.totalQuestions} Qs)`,
            }))}
            selectedIds={mcqBankIds}
            onChange={setMcqBankIds}
            emptyText="No MCQ bundles for this level yet."
          />

          <MultiSelectDropdown
            label="Essay Papers (Optional — Multi-select)"
            options={filteredEssay.map((b) => ({
              id: b.id,
              text: `${b.levelCode ?? "Essay"} v${b.versionNumber} (${b.questions.length} Qs · ${b.totalMaxMarks}m)`,
            }))}
            selectedIds={essayBankIds}
            onChange={setEssayBankIds}
            emptyText="No Essay papers for this level yet."
          />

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

          <div className="sm:col-span-2 flex justify-end pt-1">
            <Button type="submit" disabled={busy}>
              {busy ? "Scheduling..." : "Schedule Exam"}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[var(--brand-primary)]">
          Scheduled Exams ({schedules.length})
        </h2>
        {schedules.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            No exams scheduled yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 font-mono font-bold text-[var(--brand-primary)]">
                      {s.levelCode}
                    </span>
                    <span className="font-bold text-sm text-[var(--text-primary)]">
                      {s.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {new Date(s.startAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    –{" "}
                    {new Date(s.endAt).toLocaleTimeString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}{" "}
                    (Asia/Colombo)
                    {s.mcqBankIds.length > 0 ? ` · ${s.mcqBankIds.length} MCQ Bundle(s)` : ""}
                    {s.essayBankIds.length > 0 ? ` · ${s.essayBankIds.length} Essay Paper(s)` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => onDelete(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
