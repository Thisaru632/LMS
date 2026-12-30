"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileEdit, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExamLevelOption } from "./exam-center";

export interface EssayBankItem {
  id: string;
  courseId?: string;
  levelCode?: string;
  versionNumber: number;
  instructions?: string;
  passMarks: number;
  totalMaxMarks: number;
  questions: Array<{
    id: string;
    prompt: { en: string; si?: string; ta?: string };
    maxMarks: number;
  }>;
  createdAt: string;
}

export interface EssaySubmissionItem {
  id: string;
  essayBankId: string;
  courseId: string;
  learnerLmsId: string;
  learnerFullName: string;
  answers: Array<{ questionId: string; answerText: string }>;
  status: "SUBMITTED" | "GRADED";
  totalMaxMarks: number;
  awardedMarks?: number;
  passed?: boolean;
  feedback?: string;
  submittedAt: string;
}

export function AdminEssayManager({
  levels,
  essayBanks,
  canCreate,
}: {
  levels: ExamLevelOption[];
  essayBanks: EssayBankItem[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [levelCode, setLevelCode] = useState(levels[0]?.code ?? "LEVEL_1");
  const [instructions, setInstructions] = useState("");
  const [passMarks, setPassMarks] = useState(5);
  const [prompts, setPrompts] = useState<Array<{ promptEn: string; maxMarks: number }>>([
    { promptEn: "", maxMarks: 10 },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const levelMap = new Map(levels.map((l) => [l.code, l]));

  async function onSaveEssayBank(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!levelCode) {
      setError("Please select an Employee Level.");
      return;
    }
    setBusy(true);
    try {
      const url = editingBankId
        ? `/api/exams/essays/banks/${editingBankId}`
        : "/api/exams/essays/banks";
      const res = await fetch(url, {
        method: editingBankId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          levelCode,
          ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
          passMarks: Number(passMarks) || 5,
          questions: prompts.map((p, i) => ({
            id: `eq-${i + 1}`,
            prompt: { en: p.promptEn.trim() },
            maxMarks: Number(p.maxMarks) || 10,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save essay paper.");
        return;
      }
      setSuccess(
        editingBankId
          ? "Essay paper updated."
          : `Essay Paper v${data.essayBank.versionNumber} saved (Total ${data.essayBank.totalMaxMarks} marks).`
      );
      setEditingBankId(null);
      setPrompts([{ promptEn: "", maxMarks: 10 }]);
      setInstructions("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function startEditEssay(b: EssayBankItem) {
    setError(null);
    setSuccess(null);
    setEditingBankId(b.id);
    if (b.levelCode) setLevelCode(b.levelCode);
    setInstructions(b.instructions ?? "");
    setPassMarks(b.passMarks);
    setPrompts(
      b.questions.map((q) => ({ promptEn: q.prompt.en, maxMarks: q.maxMarks }))
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDeleteEssay(bankId: string) {
    if (!window.confirm("Delete this essay paper?")) return;
    setBusy(true);
    try {
      await fetch(`/api/exams/essays/banks/${bankId}`, { method: "DELETE" });
      if (editingBankId === bankId) setEditingBankId(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {canCreate && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-[var(--brand-primary)]">
            Create / Update Level Essay Questions
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Add written / scenario-based essay questions. Supervisors or Admins review learner answers and award marks.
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

          <form onSubmit={onSaveEssayBank} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Employee Level *</label>
                <select
                  required
                  value={levelCode}
                  onChange={(e) => setLevelCode(e.target.value)}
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
                <label className="block text-xs font-semibold">Pass Marks *</label>
                <input
                  type="number"
                  min={1}
                  value={passMarks}
                  onChange={(e) => setPassMarks(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Instructions (Optional)
              </label>
              <input
                placeholder="e.g. Answer in your own words based on Senu SOPs..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2.5">
              {prompts.map((p, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--brand-primary)]">
                      Essay Question #{idx + 1}
                    </span>
                    {prompts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPrompts((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <textarea
                      required
                      rows={2}
                      placeholder="Write the essay / scenario question..."
                      value={p.promptEn}
                      onChange={(e) =>
                        setPrompts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, promptEn: e.target.value } : item
                          )
                        )
                      }
                      className="sm:col-span-3 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs"
                    />
                    <div>
                      <label className="block text-[11px] font-semibold">Max Marks</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={p.maxMarks}
                        onChange={(e) =>
                          setPrompts((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, maxMarks: Number(e.target.value) }
                                : item
                            )
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPrompts((prev) => [...prev, { promptEn: "", maxMarks: 10 }])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Essay Question
              </Button>
              <div className="flex items-center gap-2">
                {editingBankId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingBankId(null);
                      setPrompts([{ promptEn: "", maxMarks: 10 }]);
                      setInstructions("");
                    }}
                  >
                    Cancel Edit
                  </Button>
                )}
                <Button type="submit" disabled={busy || levels.length === 0}>
                  {busy
                    ? "Saving..."
                    : editingBankId
                      ? "Update Essay Paper"
                      : "Save Essay Paper"}
                </Button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Active Essay Papers */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[var(--brand-primary)]">
          Active Essay Papers ({essayBanks.length})
        </h2>
        {essayBanks.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            No essay papers configured yet.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {essayBanks.map((b) => {
              const lvl = b.levelCode ? levelMap.get(b.levelCode) : undefined;
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[var(--brand-primary)]">
                      {b.levelCode ?? b.courseId ?? "GENERAL"}
                    </span>
                    <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                      v{b.versionNumber}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-sm">
                    {lvl ? lvl.name.en : b.levelCode ?? "Essay Paper"}
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {b.questions.length} question(s) · Max {b.totalMaxMarks} marks (Pass: {b.passMarks})
                  </p>
                  {canCreate && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => startEditEssay(b)}
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => handleDeleteEssay(b.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function LearnerEssayRunner({
  essayBanks,
  submissions,
}: {
  essayBanks: EssayBankItem[];
  submissions: EssaySubmissionItem[];
}) {
  const router = useRouter();
  const [selectedBank, setSelectedBank] = useState<EssayBankItem | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBank) return;
    setError(null);
    setBusy(true);
    try {
      const answers = selectedBank.questions.map((q) => ({
        questionId: q.id,
        answerText: (drafts[q.id] ?? "").trim(),
      }));
      const res = await fetch("/api/exams/essays/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ essayBankId: selectedBank.id, answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to submit essay answers.");
        return;
      }
      setDoneMsg("Essay answers submitted for Supervisor/Admin review.");
      setSelectedBank(null);
      setDrafts({});
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {doneMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {doneMsg}
        </div>
      )}

      {selectedBank ? (
        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h2 className="font-bold text-[var(--brand-primary)]">
                Written Essay Exam (v{selectedBank.versionNumber})
              </h2>
              {selectedBank.instructions && (
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedBank.instructions}
                </p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedBank(null)}
            >
              Back
            </Button>
          </div>

          {selectedBank.questions.map((q, idx) => (
            <div key={q.id} className="space-y-1.5">
              <label className="block text-sm font-semibold">
                {idx + 1}. {q.prompt.en}{" "}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  ({q.maxMarks} marks)
                </span>
              </label>
              <textarea
                required
                rows={4}
                placeholder="Type your written answer here..."
                value={drafts[q.id] ?? ""}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] p-3 text-sm"
              />
            </div>
          ))}

          <div className="flex justify-end">
            <Button type="submit" disabled={busy}>
              <Send className="h-3.5 w-3.5" />
              {busy ? "Submitting..." : "Submit Essay Answers"}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <FileEdit className="h-5 w-5 text-[var(--brand-accent)]" />
              <h2 className="text-base font-bold text-[var(--brand-primary)]">
                Available Written Essay Exams
              </h2>
            </div>
            {essayBanks.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                No essay exams available yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {essayBanks.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-[var(--brand-primary)]">
                        Essay Paper v{b.versionNumber} · {b.questions.length} question(s)
                      </p>
                      <p className="text-[var(--text-muted)]">
                        Max {b.totalMaxMarks} marks (Pass: {b.passMarks})
                      </p>
                    </div>
                    <Button size="sm" onClick={() => setSelectedBank(b)}>
                      Start Essay
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {submissions.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
              <h2 className="text-base font-bold text-[var(--brand-primary)]">
                My Essay Results
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {submissions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3"
                  >
                    <span>
                      Submitted{" "}
                      {new Date(s.submittedAt).toLocaleDateString("en-GB", {
                        timeZone: "Asia/Colombo",
                      })}
                      {s.feedback ? ` · Feedback: ${s.feedback}` : ""}
                    </span>
                    <span className="font-semibold">
                      {s.status === "GRADED"
                        ? `${s.awardedMarks}/${s.totalMaxMarks} (${s.passed ? "PASS" : "FAIL"})`
                        : "Pending Review"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
