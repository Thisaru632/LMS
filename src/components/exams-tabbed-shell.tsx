"use client";

import { useState } from "react";
import { CalendarPlus, ClipboardList, FileEdit } from "lucide-react";
import {
  AdminExamManager,
  LearnerExamRunner,
  type ExamLevelOption,
  type LearnerEnrollmentSummary,
  type QuestionBankSummary,
} from "./exam-center";
import {
  AdminEssayManager,
  LearnerEssayRunner,
  type EssayBankItem,
  type EssaySubmissionItem,
} from "./essay-exam-center";
import {
  ExamScheduleManager,
  type ExamScheduleItem,
} from "./exam-schedule-manager";

export function ExamsTabbedShell({
  canManage,
  isReviewer,
  levels,
  mcqBanks,
  enrollments,
  essayBanks,
  essaySubmissions,
  schedules,
}: {
  canManage: boolean;
  isReviewer: boolean;
  levels: ExamLevelOption[];
  mcqBanks: QuestionBankSummary[];
  enrollments: LearnerEnrollmentSummary[];
  essayBanks: EssayBankItem[];
  essaySubmissions: EssaySubmissionItem[];
  schedules: ExamScheduleItem[];
}) {
  const [tab, setTab] = useState<"mcq" | "essay" | "schedule">("mcq");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Exam sections"
        className="mb-5 inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-white p-1 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "mcq"}
          onClick={() => setTab("mcq")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "mcq"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span>MCQ Questions</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "essay"}
          onClick={() => setTab("essay")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "essay"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <FileEdit className="h-4 w-4" />
          <span>Essay Questions</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              tab === "essay"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {essayBanks.length}
          </span>
        </button>

        {canManage && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "schedule"}
            onClick={() => setTab("schedule")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "schedule"
                ? "bg-[var(--brand-primary)] text-white shadow-xs"
                : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
            }`}
          >
            <CalendarPlus className="h-4 w-4" />
            <span>Schedule Exam</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                tab === "schedule"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {schedules.length}
            </span>
          </button>
        )}
      </div>

      {tab === "mcq" ? (
        canManage ? (
          <AdminExamManager levels={levels} banks={mcqBanks} />
        ) : (
          <LearnerExamRunner enrollments={enrollments} />
        )
      ) : tab === "essay" ? (
        isReviewer ? (
          <AdminEssayManager
            levels={levels}
            essayBanks={essayBanks}
            canCreate={canManage}
          />
        ) : (
          <LearnerEssayRunner
            essayBanks={essayBanks}
            submissions={essaySubmissions}
          />
        )
      ) : (
        <ExamScheduleManager
          levels={levels}
          mcqBanks={mcqBanks}
          essayBanks={essayBanks}
          schedules={schedules}
        />
      )}
    </div>
  );
}
