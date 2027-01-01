import { redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import {
  listEssaySubmissionsForActor,
  type EssayBankDoc,
} from "@/modules/exams/essay";
import type { UserDoc } from "@/modules/identity/service";
import { AppShell } from "@/components/app-shell";
import {
  SupervisorQueueView,
  type EssaySubmissionRow,
  type StudentProgressRow,
} from "@/components/supervisor-queue-view";

function formatColombo(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default async function SupervisorQueuePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);
  if (
    actor.role !== "SUPERVISOR" &&
    actor.role !== "SUPER_ADMIN" &&
    actor.role !== "ADMIN"
  ) {
    redirect(`/${locale}/dashboard`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;

  let initialEssays: EssaySubmissionRow[] = [];
  let initialStudents: StudentProgressRow[] = [];

  if (!preview) {
    const [rawSubs, bankCol, usersCol, attemptsCol] = await Promise.all([
      listEssaySubmissionsForActor(actor),
      getCollection<EssayBankDoc>("essayBanks"),
      getCollection<UserDoc>("users"),
      getCollection<{ userId: string; scorePct?: number; passed?: boolean }>(
        "examAttempts"
      ),
    ]);

    const bankIds = Array.from(
      new Set(rawSubs.map((s) => s.essayBankId).filter(ObjectId.isValid))
    ).map((id) => new ObjectId(id));

    const banks =
      bankIds.length > 0
        ? await bankCol.find({ _id: { $in: bankIds } }).toArray()
        : [];
    const bankMap = new Map(banks.map((b) => [b._id!.toHexString(), b]));

    initialEssays = rawSubs.map((s) => {
      const bank = bankMap.get(s.essayBankId);
      const qMap = new Map(
        (bank?.questions ?? []).map((q) => [q.id, q.prompt.en])
      );
      const questionLines = s.answers
        .map((a, idx) => `${idx + 1}. ${qMap.get(a.questionId) ?? a.questionId}`)
        .join("\n");
      const answerLines = s.answers
        .map((a, idx) => `${idx + 1}. ${a.answerText}`)
        .join("\n\n");

      return {
        id: s.id,
        studentName: s.learnerFullName,
        lmsId: s.learnerLmsId,
        level: bank?.levelCode ?? s.courseId ?? "GENERAL",
        submittedAt: formatColombo(s.submittedAt),
        question: questionLines || "Essay Submission",
        answer: answerLines,
        maxMarks: s.totalMaxMarks,
        awardedMarks: s.awardedMarks ?? null,
        feedback: s.feedback ?? "",
        status:
          s.status === "GRADED"
            ? s.passed
              ? "PASSED"
              : "FAILED"
            : "PENDING",
      };
    });

    // Real learners for Tab 2
    const learners = await usersCol
      .find({ role: { $in: ["EMPLOYEE", "PARTNER_COORDINATOR"] } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    const learnerIds = learners.map((u) => u._id!.toHexString());
    const attempts =
      learnerIds.length > 0
        ? await attemptsCol
            .find({ userId: { $in: learnerIds }, scorePct: { $exists: true } })
            .toArray()
        : [];

    const bestMcqByUser = new Map<string, number>();
    for (const a of attempts) {
      if (typeof a.scorePct === "number") {
        const prev = bestMcqByUser.get(a.userId) ?? -1;
        if (a.scorePct > prev) bestMcqByUser.set(a.userId, a.scorePct);
      }
    }

    const latestEssayByLmsId = new Map<
      string,
      { status: string; awardedMarks?: number; totalMaxMarks: number }
    >();
    for (const s of rawSubs) {
      if (!latestEssayByLmsId.has(s.learnerLmsId)) {
        latestEssayByLmsId.set(s.learnerLmsId, {
          status: s.status,
          awardedMarks: s.awardedMarks,
          totalMaxMarks: s.totalMaxMarks,
        });
      }
    }

    initialStudents = learners.map((u) => {
      const uid = u._id!.toHexString();
      const bestMcq = bestMcqByUser.get(uid);
      const essay = latestEssayByLmsId.get(u.lmsId);
      const essayLabel = !essay
        ? "—"
        : essay.status === "GRADED"
          ? `${essay.awardedMarks ?? 0} / ${essay.totalMaxMarks}`
          : "Pending";

      return {
        id: uid,
        studentName: u.profile.fullName,
        lmsId: u.lmsId,
        level: u.placement.employeeLevelId ?? "LEVEL_1",
        videosCompleted: "—",
        callRecordsListened: "—",
        mcqMarks: bestMcq !== undefined ? `${Math.round(bestMcq)}%` : "—",
        essayMarks: essayLabel,
        completionStatus: "PENDING",
      };
    });
  }

  return (
    <AppShell locale={locale} actor={actor}>
      <SupervisorQueueView
        isSuperAdmin={actor.role === "SUPER_ADMIN"}
        initialEssays={initialEssays}
        initialStudents={initialStudents}
      />
    </AppShell>
  );
}
