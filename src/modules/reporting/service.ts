import ExcelJS from "exceljs";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { UserDoc } from "@/modules/identity/service";
import type { EnrollmentDoc } from "@/modules/assignments/service";
import type { ExamAttemptDoc } from "@/modules/exams/service";
import type { VideoProgressDoc } from "@/modules/learning/video";

/**
 * Prevents Excel/CSV formula injection (=, +, -, @, tab, CR) on untrusted text fields.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export interface AnalyticsFilters {
  departmentId?: string;
  partnerGroupId?: string;
  courseCode?: string;
  fromIso?: string;
  toIso?: string;
}

export interface ScopedAnalyticsResult {
  generatedAtUtc: string;
  timezone: "Asia/Colombo";
  disclaimer: string;
  completionRateDenominator: string;
  summary: {
    totalEnrollments: number;
    notStarted: number;
    inProgress: number;
    completed: number;
    overdue: number;
    pendingApproval: number;
    completionRatePct: number;
  };
  exams: {
    uniqueLearnersAttempted: number;
    uniqueLearnersPassed: number;
    totalAttempts: number;
    passedAttempts: number;
    failedAttempts: number;
    attemptPassRatePct: number;
    learnerPassRatePct: number;
  };
  video: {
    totalApproxActiveMinutes: number;
    avgCoveragePct: number;
  };
  breakdownByGroup: Array<{
    group: string;
    assigned: number;
    completed: number;
    overdue: number;
  }>;
  retrainingNeeded: Array<{
    lmsId: string;
    fullName: string;
    courseCode: string;
    reason: string;
  }>;
  lmsLearnerRanking: Array<{
    lmsId: string;
    fullName: string;
    completedCourses: number;
    avgBestMcqScorePct: number;
  }>;
}

export async function getScopedManagementAnalytics(
  actor: AuthActor,
  filters: AnalyticsFilters = {}
): Promise<ScopedAnalyticsResult> {
  assertPermission(actor, "reports:read");

  const [usersCol, enrollmentsCol, attemptsCol, videoCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<EnrollmentDoc>("enrollments"),
    getCollection<ExamAttemptDoc>("examAttempts"),
    getCollection<VideoProgressDoc>("videoProgress"),
  ]);

  // Build strict scoped user filter (never expose out-of-scope learners)
  const userFilter: Record<string, unknown> = {};
  if (actor.role !== "SUPER_ADMIN" && !actor.orgScope.global) {
    const scopeOr: Record<string, unknown>[] = [];
    if (actor.orgScope.departmentIds?.length) {
      scopeOr.push({ "placement.departmentId": { $in: actor.orgScope.departmentIds } });
    }
    if (actor.orgScope.partnerGroupIds?.length) {
      scopeOr.push({ "placement.partnerGroupId": { $in: actor.orgScope.partnerGroupIds } });
    }
    if (actor.orgScope.teamIds?.length) {
      scopeOr.push({ "placement.teamId": { $in: actor.orgScope.teamIds } });
    }
    if (actor.orgScope.batchIds?.length) {
      scopeOr.push({ "placement.batchId": { $in: actor.orgScope.batchIds } });
    }
    if (scopeOr.length === 0) {
      userFilter._id = null; // Deny by default when no scope granted
    } else {
      userFilter.$or = scopeOr;
    }
  }
  if (filters.departmentId) userFilter["placement.departmentId"] = filters.departmentId;
  if (filters.partnerGroupId) userFilter["placement.partnerGroupId"] = filters.partnerGroupId;

  const scopedUsers = await usersCol
    .find(userFilter, {
      projection: { lmsId: 1, "profile.fullName": 1, placement: 1 },
    })
    .limit(5000)
    .toArray();
  const userMap = new Map(scopedUsers.map((u) => [u._id!.toHexString(), u]));
  const scopedUserIds = [...userMap.keys()];

  const enrollFilter: Record<string, unknown> = {
    userId: { $in: scopedUserIds },
  };
  if (filters.courseCode) enrollFilter.courseCode = filters.courseCode;
  if (filters.fromIso || filters.toIso) {
    const dateRange: Record<string, Date> = {};
    if (filters.fromIso) dateRange.$gte = new Date(filters.fromIso);
    if (filters.toIso) dateRange.$lte = new Date(filters.toIso);
    enrollFilter.createdAt = dateRange;
  }

  const enrollments = await enrollmentsCol.find(enrollFilter).limit(10000).toArray();
  const enrollIds = enrollments.map((e) => e._id!.toHexString());

  const [attempts, videoDocs] = await Promise.all([
    attemptsCol
      .find({ enrollmentId: { $in: enrollIds }, status: { $ne: "IN_PROGRESS" } })
      .limit(20000)
      .toArray(),
    videoCol.find({ enrollmentId: { $in: enrollIds } }).limit(20000).toArray(),
  ]);

  const now = new Date();
  let notStarted = 0;
  let inProgress = 0;
  let completed = 0;
  let overdue = 0;
  let pendingApproval = 0;

  const groupMap = new Map<string, { assigned: number; completed: number; overdue: number }>();
  const retrainingNeeded: ScopedAnalyticsResult["retrainingNeeded"] = [];

  for (const e of enrollments) {
    const u = userMap.get(e.userId);
    const groupKey =
      u?.placement.departmentId ?? u?.placement.partnerGroupId ?? "UNASSIGNED";
    const grp = groupMap.get(groupKey) ?? { assigned: 0, completed: 0, overdue: 0 };
    grp.assigned += 1;

    if (e.status === "ASSIGNED") notStarted += 1;
    else if (e.status === "COMPLETED") {
      completed += 1;
      grp.completed += 1;
    } else {
      inProgress += 1;
    }

    const isOverdue = e.status !== "COMPLETED" && e.dueAt.getTime() < now.getTime();
    if (isOverdue) {
      overdue += 1;
      grp.overdue += 1;
      if (u) {
        retrainingNeeded.push({
          lmsId: u.lmsId,
          fullName: u.profile.fullName,
          courseCode: e.courseCode,
          reason: "Overdue enrollment",
        });
      }
    }

    if (
      e.status !== "COMPLETED" &&
      e.gateStatus.videoPassed &&
      e.gateStatus.mcqPassed &&
      e.gateStatus.practicalPassed &&
      !e.gateStatus.supervisorApproved
    ) {
      pendingApproval += 1;
    }

    groupMap.set(groupKey, grp);
  }

  // Exam metrics: strictly separate unique learners vs total attempts
  const learnersAttempted = new Set<string>();
  const learnersPassed = new Set<string>();
  let passedAttempts = 0;
  let failedAttempts = 0;
  const bestScoreByUserCourse = new Map<string, number>();

  for (const a of attempts) {
    learnersAttempted.add(a.userId);
    if (a.passed) {
      passedAttempts += 1;
      learnersPassed.add(a.userId);
    } else {
      failedAttempts += 1;
    }
    const key = `${a.userId}:${a.courseId}`;
    const prev = bestScoreByUserCourse.get(key) ?? 0;
    if ((a.scorePct ?? 0) > prev) {
      bestScoreByUserCourse.set(key, a.scorePct ?? 0);
    }
  }

  const totalApproxActiveSec = videoDocs.reduce(
    (sum, v) => sum + (v.activePlaybackSec ?? 0),
    0
  );
  const avgCoveragePct =
    videoDocs.length > 0
      ? Number(
          (
            videoDocs.reduce((sum, v) => sum + (v.coveragePct ?? 0), 0) /
            videoDocs.length
          ).toFixed(2)
        )
      : 0;

  // Controlled LMS-only ranking (completed courses + avg best MCQ score; zero ERP/sales fabrication)
  const completedCountByUser = new Map<string, number>();
  for (const e of enrollments) {
    if (e.status === "COMPLETED") {
      completedCountByUser.set(e.userId, (completedCountByUser.get(e.userId) ?? 0) + 1);
    }
  }

  const ranking: ScopedAnalyticsResult["lmsLearnerRanking"] = scopedUsers
    .map((u) => {
      const uid = u._id!.toHexString();
      const userScores = [...bestScoreByUserCourse.entries()]
        .filter(([k]) => k.startsWith(`${uid}:`))
        .map(([, v]) => v);
      const avgScore =
        userScores.length > 0
          ? Number(
              (userScores.reduce((s, n) => s + n, 0) / userScores.length).toFixed(2)
            )
          : 0;
      return {
        lmsId: u.lmsId,
        fullName: u.profile.fullName,
        completedCourses: completedCountByUser.get(uid) ?? 0,
        avgBestMcqScorePct: avgScore,
      };
    })
    .sort(
      (a, b) =>
        b.completedCourses - a.completedCourses ||
        b.avgBestMcqScorePct - a.avgBestMcqScorePct
    )
    .slice(0, 50);

  const totalEnrollments = enrollments.length;
  const completionRatePct =
    totalEnrollments > 0
      ? Number(((completed / totalEnrollments) * 100).toFixed(2))
      : 0;

  return {
    generatedAtUtc: now.toISOString(),
    timezone: "Asia/Colombo",
    disclaimer:
      "LMS-recorded viewing time and exam scores reflect training activity only and do not represent workplace or sales performance.",
    completionRateDenominator:
      "completed / total scoped enrollments (excluding archived records)",
    summary: {
      totalEnrollments,
      notStarted,
      inProgress,
      completed,
      overdue,
      pendingApproval,
      completionRatePct,
    },
    exams: {
      uniqueLearnersAttempted: learnersAttempted.size,
      uniqueLearnersPassed: learnersPassed.size,
      totalAttempts: attempts.length,
      passedAttempts,
      failedAttempts,
      attemptPassRatePct:
        attempts.length > 0
          ? Number(((passedAttempts / attempts.length) * 100).toFixed(2))
          : 0,
      learnerPassRatePct:
        learnersAttempted.size > 0
          ? Number(((learnersPassed.size / learnersAttempted.size) * 100).toFixed(2))
          : 0,
    },
    video: {
      totalApproxActiveMinutes: Number((totalApproxActiveSec / 60).toFixed(1)),
      avgCoveragePct,
    },
    breakdownByGroup: [...groupMap.entries()].map(([group, stats]) => ({
      group,
      ...stats,
    })),
    retrainingNeeded: retrainingNeeded.slice(0, 100),
    lmsLearnerRanking: ranking,
  };
}

export async function exportAnalyticsExcel(
  actor: AuthActor,
  filters: AnalyticsFilters = {}
): Promise<Buffer> {
  assertPermission(actor, "reports:export");
  const data = await getScopedManagementAnalytics(actor, filters);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SENU Training Academy";
  wb.created = new Date();

  const summarySheet = wb.addWorksheet("Summary KPIs");
  summarySheet.addRow(["SENU Training Academy — Scoped Management Report"]);
  summarySheet.addRow(["Generated (UTC)", data.generatedAtUtc]);
  summarySheet.addRow(["Timezone", data.timezone]);
  summarySheet.addRow(["Note", data.disclaimer]);
  summarySheet.addRow([]);
  summarySheet.addRow(["Metric", "Value"]);
  summarySheet.addRow(["Total Scoped Enrollments", data.summary.totalEnrollments]);
  summarySheet.addRow(["Not Started", data.summary.notStarted]);
  summarySheet.addRow(["In Progress", data.summary.inProgress]);
  summarySheet.addRow(["Completed", data.summary.completed]);
  summarySheet.addRow(["Overdue", data.summary.overdue]);
  summarySheet.addRow(["Pending Final Approval", data.summary.pendingApproval]);
  summarySheet.addRow(["Completion Rate (%)", data.summary.completionRatePct]);
  summarySheet.addRow(["Unique Learners Attempted MCQ", data.exams.uniqueLearnersAttempted]);
  summarySheet.addRow(["Unique Learners Passed MCQ", data.exams.uniqueLearnersPassed]);
  summarySheet.addRow(["Total MCQ Attempts", data.exams.totalAttempts]);

  const rankSheet = wb.addWorksheet("LMS Learner Ranking");
  rankSheet.addRow(["LMS ID", "Full Name", "Completed Courses", "Avg Best MCQ (%)"]);
  for (const row of data.lmsLearnerRanking) {
    rankSheet.addRow([
      sanitizeSpreadsheetCell(row.lmsId),
      sanitizeSpreadsheetCell(row.fullName),
      row.completedCourses,
      row.avgBestMcqScorePct,
    ]);
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "report.exported",
    resourceType: "report",
    resourceId: "management_excel",
    metadata: { format: "xlsx", filters, totalEnrollments: data.summary.totalEnrollments },
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function exportAnalyticsPdf(
  actor: AuthActor,
  filters: AnalyticsFilters = {}
): Promise<Uint8Array> {
  assertPermission(actor, "reports:export");
  const data = await getScopedManagementAnalytics(actor, filters);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Portrait
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let y = 790;
  page.drawText("SENU Training Academy — Scoped Management Report", {
    x: 48,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.043, 0.31, 0.424),
  });
  y -= 22;
  page.drawText(`Generated (UTC): ${data.generatedAtUtc}  |  Display TZ: Asia/Colombo`, {
    x: 48,
    y,
    size: 9,
    font: fontReg,
    color: rgb(0.3, 0.35, 0.42),
  });
  y -= 28;

  const lines = [
    `Total Scoped Enrollments: ${data.summary.totalEnrollments}`,
    `Not Started: ${data.summary.notStarted}   |   In Progress: ${data.summary.inProgress}   |   Completed: ${data.summary.completed}`,
    `Overdue: ${data.summary.overdue}   |   Pending Supervisor Approval: ${data.summary.pendingApproval}`,
    `Completion Rate: ${data.summary.completionRatePct}% (${data.completionRateDenominator})`,
    `MCQ Unique Learners Attempted: ${data.exams.uniqueLearnersAttempted}   |   Unique Passed: ${data.exams.uniqueLearnersPassed}`,
    `MCQ Total Attempts: ${data.exams.totalAttempts}   |   Attempt Pass Rate: ${data.exams.attemptPassRatePct}%`,
    `Approx. Active Video Time: ${data.video.totalApproxActiveMinutes} mins   |   Avg Coverage: ${data.video.avgCoveragePct}%`,
  ];

  for (const line of lines) {
    page.drawText(line, { x: 48, y, size: 11, font: fontReg, color: rgb(0.1, 0.12, 0.18) });
    y -= 20;
  }

  y -= 16;
  page.drawText(data.disclaimer, {
    x: 48,
    y,
    size: 8.5,
    font: fontReg,
    color: rgb(0.45, 0.3, 0.05),
  });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "report.exported",
    resourceType: "report",
    resourceId: "management_pdf",
    metadata: { format: "pdf", filters, totalEnrollments: data.summary.totalEnrollments },
  });

  return pdfDoc.save();
}
