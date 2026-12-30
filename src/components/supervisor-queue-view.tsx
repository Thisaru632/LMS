"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileEdit,
  Headphones,
  Search,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface SampleEssaySubmission {
  id: string;
  studentName: string;
  lmsId: string;
  level: "LEVEL_1" | "LEVEL_2";
  submittedAt: string;
  question: string;
  answer: string;
  maxMarks: number;
  awardedMarks: number | null;
  feedback: string;
  status: "PENDING" | "PASSED" | "FAILED";
}

interface SampleStudentProgress {
  id: string;
  studentName: string;
  lmsId: string;
  level: "LEVEL_1" | "LEVEL_2";
  videosCompleted: string;
  callRecordsListened: string;
  mcqMarks: string;
  essayMarks: string;
  completionStatus: "PENDING" | "COMPLETED" | "NOT_COMPLETED";
}

const INITIAL_ESSAYS: SampleEssaySubmission[] = [
  {
    id: "es-1",
    studentName: "[SAMPLE] Kasun Perera",
    lmsId: "LMS-000012",
    level: "LEVEL_1",
    submittedAt: "2026-12-29 14:20",
    question:
      "Explain the proper greeting and luggage-verification steps when handling an airport transfer inquiry.",
    answer:
      "First greet the customer politely using the Senu Cabs & Tours standard greeting, confirm flight arrival time, passenger count, and exact luggage count (large bags + hand luggage) before recommending the appropriate vehicle class.",
    maxMarks: 20,
    awardedMarks: null,
    feedback: "",
    status: "PENDING",
  },
  {
    id: "es-2",
    studentName: "[SAMPLE] Nimali Silva",
    lmsId: "LMS-000015",
    level: "LEVEL_2",
    submittedAt: "2026-12-29 16:05",
    question:
      "How should a Partner Coordinator handle a last-minute route change from City to Mountain rate?",
    answer:
      "Verify the revised itinerary, recalculate the quotation using the approved Mountain rate sheet, inform the partner of the updated fare clearly before confirming, and log the change in the booking notes.",
    maxMarks: 20,
    awardedMarks: 18,
    feedback: "Clear and accurate SOP sequence.",
    status: "PASSED",
  },
];

const INITIAL_STUDENTS: SampleStudentProgress[] = [
  {
    id: "st-1",
    studentName: "[SAMPLE] Kasun Perera",
    lmsId: "LMS-000012",
    level: "LEVEL_1",
    videosCompleted: "6 / 6",
    callRecordsListened: "4 / 4",
    mcqMarks: "88%",
    essayMarks: "Pending",
    completionStatus: "PENDING",
  },
  {
    id: "st-2",
    studentName: "[SAMPLE] Nimali Silva",
    lmsId: "LMS-000015",
    level: "LEVEL_2",
    videosCompleted: "8 / 8",
    callRecordsListened: "5 / 5",
    mcqMarks: "92%",
    essayMarks: "18 / 20",
    completionStatus: "PENDING",
  },
  {
    id: "st-3",
    studentName: "[SAMPLE] Dilshan Fernando",
    lmsId: "LMS-000019",
    level: "LEVEL_1",
    videosCompleted: "5 / 6",
    callRecordsListened: "2 / 4",
    mcqMarks: "64%",
    essayMarks: "11 / 20",
    completionStatus: "NOT_COMPLETED",
  },
];

export function SupervisorQueueView({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [activeTab, setActiveTab] = useState<"essays" | "progress">("essays");
  const [essays, setEssays] = useState<SampleEssaySubmission[]>(INITIAL_ESSAYS);
  const [students, setStudents] = useState<SampleStudentProgress[]>(INITIAL_STUDENTS);

  // Filters for Student Progress tab
  const [levelFilter, setLevelFilter] = useState<"ALL" | "LEVEL_1" | "LEVEL_2">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Local grading inputs for Essay tab
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [draftFeedback, setDraftFeedback] = useState<Record<string, string>>({});

  function handleGradeEssay(id: string, decision: "PASSED" | "FAILED") {
    const rawMark = draftMarks[id];
    const markNum = rawMark !== undefined && rawMark !== "" ? Number(rawMark) : 0;
    const fb = draftFeedback[id] ?? "";

    setEssays((prev) =>
      prev.map((e) =>
        e.id === id
          ? {
              ...e,
              awardedMarks: markNum,
              feedback: fb || (decision === "PASSED" ? "Approved" : "Needs rework"),
              status: decision,
            }
          : e
      )
    );
  }

  function handleSetCompletion(
    studentId: string,
    status: "COMPLETED" | "NOT_COMPLETED"
  ) {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, completionStatus: status } : s
      )
    );
  }

  const filteredStudents = students.filter((s) => {
    if (levelFilter !== "ALL" && s.level !== levelFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.lmsId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingEssayCount = essays.filter((e) => e.status === "PENDING").length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-[var(--brand-accent)]" />
          <div>
            <h1 className="text-xl font-bold text-[var(--brand-primary)]">
              Supervisor Review &amp; Completion Queue
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Review submitted Essay answers and verify student videos, call records, MCQ &amp; Essay marks for final approval.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold text-amber-900">
          FRONTEND UI PREVIEW (SAMPLE DATA)
        </span>
      </div>

      {/* 2-Tab Switcher */}
      <div
        role="tablist"
        aria-label="Supervisor queue sections"
        className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-white p-1 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "essays"}
          onClick={() => setActiveTab("essays")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "essays"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <FileEdit className="h-4 w-4" />
          <span>Essay Submissions</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "essays"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {pendingEssayCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "progress"}
          onClick={() => setActiveTab("progress")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "progress"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Student Progress &amp; Final Approval</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "progress"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {students.length}
          </span>
        </button>
      </div>

      {/* TAB 1: Essay Submissions */}
      {activeTab === "essays" && (
        <section className="space-y-3">
          {essays.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[var(--text-primary)]">
                    {item.studentName}
                  </span>
                  <span className="font-mono text-xs text-[var(--brand-primary)] font-semibold">
                    {item.lmsId}
                  </span>
                  <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-primary)]">
                    {item.level}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-muted)]">{item.submittedAt}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      item.status === "PASSED"
                        ? "bg-emerald-50 text-emerald-800"
                        : item.status === "FAILED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {item.status}
                    {item.awardedMarks !== null
                      ? ` · ${item.awardedMarks}/${item.maxMarks}`
                      : ""}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-[var(--border-subtle)]">
                <p className="font-semibold text-[var(--brand-primary)]">
                  Q: {item.question}
                </p>
                <p className="whitespace-pre-wrap text-[var(--text-primary)] leading-relaxed">
                  {item.answer}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center pt-1">
                <input
                  type="number"
                  min={0}
                  max={item.maxMarks}
                  placeholder={`Marks (0–${item.maxMarks})`}
                  value={
                    draftMarks[item.id] ??
                    (item.awardedMarks !== null ? String(item.awardedMarks) : "")
                  }
                  onChange={(e) =>
                    setDraftMarks((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Supervisor feedback..."
                  value={draftFeedback[item.id] ?? item.feedback}
                  onChange={(e) =>
                    setDraftFeedback((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  className="sm:col-span-6 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                />
                <div className="sm:col-span-4 flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => handleGradeEssay(item.id, "PASSED")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Pass
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleGradeEssay(item.id, "FAILED")}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Fail
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* TAB 2: Student Progress & Final Approval Table */}
      {activeTab === "progress" && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                placeholder="Search student name or LMS ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              {(["ALL", "LEVEL_1", "LEVEL_2"] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                    levelFilter === lvl
                      ? "bg-[var(--brand-primary)] text-white"
                      : "bg-slate-100 text-[var(--text-muted)] hover:bg-slate-200"
                  }`}
                >
                  {lvl === "ALL" ? "All Levels" : lvl === "LEVEL_1" ? "Level 1" : "Level 2"}
                </button>
              ))}
            </div>
          </div>

          {/* Progress & Final Action Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 pr-3">Student Name</th>
                  <th className="py-2.5 pr-3">LMS ID</th>
                  <th className="py-2.5 pr-3">Level</th>
                  <th className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1">
                      <Video className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
                      Videos Watched
                    </span>
                  </th>
                  <th className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1">
                      <Headphones className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
                      Call Records
                    </span>
                  </th>
                  <th className="py-2.5 pr-3">MCQ Marks</th>
                  <th className="py-2.5 pr-3">Essay Marks</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">
                    {isSuperAdmin ? "Super Admin Action" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-semibold text-[var(--text-primary)]">
                      {st.studentName}
                    </td>
                    <td className="py-3 pr-3 font-mono text-[var(--brand-primary)] font-semibold">
                      {st.lmsId}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-primary)]">
                        {st.level === "LEVEL_1" ? "Level 1" : "Level 2"}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-medium">{st.videosCompleted}</td>
                    <td className="py-3 pr-3 font-medium">{st.callRecordsListened}</td>
                    <td className="py-3 pr-3 font-semibold">{st.mcqMarks}</td>
                    <td className="py-3 pr-3 font-semibold">{st.essayMarks}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          st.completionStatus === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-800"
                            : st.completionStatus === "NOT_COMPLETED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {st.completionStatus === "COMPLETED"
                          ? "Completed"
                          : st.completionStatus === "NOT_COMPLETED"
                            ? "Not Completed"
                            : "Pending"}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => handleSetCompletion(st.id, "COMPLETED")}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Success
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSetCompletion(st.id, "NOT_COMPLETED")}
                        >
                          <XCircle className="h-3 w-3" />
                          Not Done
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[var(--text-muted)]">
                      No matching students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
