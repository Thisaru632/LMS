"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Pencil, Play, Plus, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ExamCourseOption {
  id: string;
  code: string;
  titleEn: string;
}

export interface QuestionBankSummary {
  id: string;
  courseId?: string;
  levelCode?: string;
  versionNumber: number;
  questionCountPerAttempt: number;
  totalQuestions: number;
  questions?: Array<{
    id: string;
    stem: { en: string; si?: string; ta?: string };
    options: Array<{ id: string; label: { en: string; si?: string; ta?: string } }>;
    correctOptionId: string;
    points: number;
  }>;
  createdAt: string;
}

export interface ExamLevelOption {
  code: string;
  name: { en: string; si?: string; ta?: string };
}

export interface LearnerEnrollmentSummary {
  id: string;
  courseCode: string;
  status: string;
  videoPassed: boolean;
  mcqPassed: boolean;
}

interface DraftQuestion {
  stemEn: string;
  optA: string;
  optB: string;
  optC: string;
  optD: string;
  correctOptionId: "a" | "b" | "c" | "d";
}

interface ActiveAttemptState {
  attemptId: string;
  attemptNumber: number;
  expiresAt: string;
  questions: Array<{
    id: string;
    stem: { en: string; si?: string; ta?: string };
    options: Array<{ id: string; label: { en: string; si?: string; ta?: string } }>;
    points: number;
  }>;
}

export function AdminExamManager({
  levels,
  banks,
}: {
  levels: ExamLevelOption[];
  banks: QuestionBankSummary[];
}) {
  const router = useRouter();
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [levelCode, setLevelCode] = useState(levels[0]?.code ?? "LEVEL_1");
  const [questionCountPerAttempt, setQuestionCountPerAttempt] = useState(1);
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    { stemEn: "", optA: "", optB: "", optC: "", optD: "", correctOptionId: "a" },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const levelMap = new Map(levels.map((l) => [l.code, l]));

  function updateQuestion(idx: number, patch: Partial<DraftQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function addQuestionRow() {
    setQuestions((prev) => [
      ...prev,
      { stemEn: "", optA: "", optB: "", optC: "", optD: "", correctOptionId: "a" },
    ]);
  }

  function removeQuestionRow(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  async function onSaveBank(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!levelCode) {
      setError("Please select an Employee Level.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        levelCode,
        questionCountPerAttempt: Math.min(
          Math.max(1, Number(questionCountPerAttempt) || 1),
          questions.length
        ),
        isTestPlaceholder: false,
        questions: questions.map((q, i) => ({
          id: `q-${i + 1}`,
          stem: { en: q.stemEn.trim() },
          options: [
            { id: "a", label: { en: q.optA.trim() } },
            { id: "b", label: { en: q.optB.trim() } },
            ...(q.optC.trim() ? [{ id: "c", label: { en: q.optC.trim() } }] : []),
            ...(q.optD.trim() ? [{ id: "d", label: { en: q.optD.trim() } }] : []),
          ],
          correctOptionId: q.correctOptionId,
          points: 1,
        })),
      };

      const url = editingBankId
        ? `/api/exams/banks/${editingBankId}`
        : "/api/exams/banks";
      const res = await fetch(url, {
        method: editingBankId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingBankId
            ? {
                levelCode: payload.levelCode,
                questionCountPerAttempt: payload.questionCountPerAttempt,
                questions: payload.questions,
              }
            : payload
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save question bank.");
        return;
      }

      setSuccess(
        editingBankId
          ? `Question Bank updated (${questions.length} question(s)).`
          : `Question Bank v${data.questionBank.versionNumber} saved (${questions.length} question(s)).`
      );
      setEditingBankId(null);
      setQuestions([
        { stemEn: "", optA: "", optB: "", optC: "", optD: "", correctOptionId: "a" },
      ]);
      router.refresh();
    } catch {
      setError("Network error while saving question bank.");
    } finally {
      setBusy(false);
    }
  }

  function startEditBank(bank: QuestionBankSummary) {
    setError(null);
    setSuccess(null);
    setEditingBankId(bank.id);
    if (bank.levelCode) setLevelCode(bank.levelCode);
    setQuestionCountPerAttempt(bank.questionCountPerAttempt);
    if (bank.questions && bank.questions.length > 0) {
      setQuestions(
        bank.questions.map((q) => ({
          stemEn: q.stem.en,
          optA: q.options.find((o) => o.id === "a")?.label.en ?? q.options[0]?.label.en ?? "",
          optB: q.options.find((o) => o.id === "b")?.label.en ?? q.options[1]?.label.en ?? "",
          optC: q.options.find((o) => o.id === "c")?.label.en ?? "",
          optD: q.options.find((o) => o.id === "d")?.label.en ?? "",
          correctOptionId: (["a", "b", "c", "d"].includes(q.correctOptionId)
            ? q.correctOptionId
            : "a") as "a" | "b" | "c" | "d",
        }))
      );
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDeleteBank(bankId: string) {
    if (!window.confirm("Delete this MCQ question bundle?")) return;
    setBusy(true);
    try {
      await fetch(`/api/exams/banks/${bankId}`, { method: "DELETE" });
      if (editingBankId === bankId) setEditingBankId(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[var(--brand-primary)]">
          Create / Update Level MCQ Question Bank
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Saving creates a new versioned question bank; historical learner attempts keep their original version. Answer keys are never sent to learner browsers.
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

        <form onSubmit={onSaveBank} className="mt-4 space-y-4">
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
              <label className="block text-xs font-semibold">
                Questions Drawn Per Attempt *
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, questions.length)}
                value={questionCountPerAttempt}
                onChange={(e) => setQuestionCountPerAttempt(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--brand-primary)]">
                    Question #{idx + 1}
                  </span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestionRow(idx)}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <input
                  required
                  placeholder="Enter question text..."
                  value={q.stemEn}
                  onChange={(e) => updateQuestion(idx, { stemEn: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Option A *"
                    value={q.optA}
                    onChange={(e) => updateQuestion(idx, { optA: e.target.value })}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    required
                    placeholder="Option B *"
                    value={q.optB}
                    onChange={(e) => updateQuestion(idx, { optB: e.target.value })}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Option C (Optional)"
                    value={q.optC}
                    onChange={(e) => updateQuestion(idx, { optC: e.target.value })}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Option D (Optional)"
                    value={q.optD}
                    onChange={(e) => updateQuestion(idx, { optD: e.target.value })}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">Correct Answer:</span>
                  <select
                    value={q.correctOptionId}
                    onChange={(e) =>
                      updateQuestion(idx, {
                        correctOptionId: e.target.value as "a" | "b" | "c" | "d",
                      })
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs font-semibold"
                  >
                    <option value="a">Option A</option>
                    <option value="b">Option B</option>
                    {q.optC.trim() && <option value="c">Option C</option>}
                    {q.optD.trim() && <option value="d">Option D</option>}
                  </select>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={addQuestionRow}>
              <Plus className="h-3.5 w-3.5" />
              Add Another Question
            </Button>
            <div className="flex items-center gap-2">
              {editingBankId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingBankId(null);
                    setQuestions([
                      { stemEn: "", optA: "", optB: "", optC: "", optD: "", correctOptionId: "a" },
                    ]);
                  }}
                >
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" disabled={busy || levels.length === 0}>
                {busy
                  ? "Saving..."
                  : editingBankId
                    ? "Update Question Bank"
                    : "Save Question Bank"}
              </Button>
            </div>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[var(--brand-primary)]">
          Active Question Banks ({banks.length})
        </h2>
        {banks.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            No question banks created yet.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {banks.map((b) => {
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
                    {lvl ? lvl.name.en : b.levelCode ?? "MCQ Bank"}
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {b.totalQuestions} total questions · draws {b.questionCountPerAttempt} per attempt
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => startEditBank(b)}
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => handleDeleteBank(b.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function LearnerExamRunner({
  enrollments,
}: {
  enrollments: LearnerEnrollmentSummary[];
}) {
  const router = useRouter();
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttemptState | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    scorePct: number;
    passed: boolean;
    passMarkPct: number;
    attemptNumber: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function startExam(enrollmentId: string) {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const res = await fetch("/api/exams/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to start exam.");
        return;
      }
      setActiveAttempt({
        attemptId: data.attemptId,
        attemptNumber: data.attemptNumber,
        expiresAt: data.expiresAt,
        questions: data.questions,
      });
      setAnswers(data.savedAnswers ?? {});
    } catch {
      setError("Network error while starting exam.");
    } finally {
      setBusy(false);
    }
  }

  async function submitExam(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAttempt) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/exams/${activeAttempt.attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Submission failed.");
        return;
      }
      setResult({
        scorePct: data.scorePct,
        passed: data.passed,
        passMarkPct: data.passMarkPct,
        attemptNumber: data.attemptNumber,
      });
      setActiveAttempt(null);
      router.refresh();
    } catch {
      setError("Network error while submitting exam.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            result.passed
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {result.passed ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <p className="font-bold">
              Attempt #{result.attemptNumber}: {result.passed ? "PASSED" : "NOT PASSED"} —{" "}
              {result.scorePct}% (Pass mark: {result.passMarkPct}%)
            </p>
            <p className="text-xs opacity-90">
              Your score has been recorded on the server.
            </p>
          </div>
        </div>
      )}

      {activeAttempt ? (
        <form
          onSubmit={submitExam}
          className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <h2 className="font-bold text-[var(--brand-primary)]">
              Active Exam — Attempt #{activeAttempt.attemptNumber}
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              Deadline:{" "}
              {new Date(activeAttempt.expiresAt).toLocaleTimeString("en-GB", {
                timeZone: "Asia/Colombo",
              })}{" "}
              (Asia/Colombo)
            </span>
          </div>

          {activeAttempt.questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-4"
            >
              <p className="text-sm font-semibold">
                {idx + 1}. {q.stem.en}
              </p>
              <div className="mt-2.5 space-y-1.5">
                {q.options.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-[var(--border-subtle)] cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={opt.id}
                      checked={answers[q.id] === opt.id}
                      onChange={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                      }
                    />
                    <span>{opt.label.en}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <Button type="submit" disabled={busy}>
              {busy ? "Submitting..." : "Submit Exam"}
            </Button>
          </div>
        </form>
      ) : (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[var(--brand-accent)]" />
            <h2 className="text-base font-bold text-[var(--brand-primary)]">
              Assigned Course Exams
            </h2>
          </div>

          {enrollments.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--text-muted)]">
              No assigned course exams yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {enrollments.map((enr) => (
                <div
                  key={enr.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[var(--brand-primary)]">
                      {enr.courseCode}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Status: {enr.status} · Video Gate:{" "}
                      {enr.videoPassed ? "Passed" : "Pending (≥ 90%)"} · MCQ:{" "}
                      {enr.mcqPassed ? "Passed" : "Pending"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={busy || !enr.videoPassed}
                    onClick={() => startExam(enr.id)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    {enr.mcqPassed ? "Retake / View" : "Start Exam"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
