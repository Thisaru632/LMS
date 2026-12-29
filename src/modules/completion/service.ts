import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection, nextSequence } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { emitDomainEvent } from "@/modules/events/service";
import { AuthError, assertScopedAccess } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { UserDoc } from "@/modules/identity/service";
import type { CourseDoc } from "@/modules/content/service";
import type { EnrollmentDoc } from "@/modules/assignments/service";
import type { ExamAttemptDoc } from "@/modules/exams/service";
import type { PracticalSubmissionDoc } from "@/modules/practical/service";
import { generateCertificatePdfBytes } from "@/modules/certificates/pdf";

export const finalApprovalSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    comments: z.string().trim().min(3).max(2000),
  })
  .strict();

export interface CompletionApprovalDoc {
  _id?: ObjectId;
  enrollmentId: string;
  userId: string;
  supervisorId: string;
  delegationId?: string;
  decision: "APPROVE" | "REJECT";
  comments: string;
  gateSnapshot: EnrollmentDoc["gateStatus"];
  decidedAt: Date;
}

export interface CertificateDoc {
  _id?: ObjectId;
  certificateId: string;
  enrollmentId: string;
  userId: string;
  courseId: string;
  courseCode: string;
  courseVersionNumber: number;
  status: "ISSUED" | "PENDING" | "ERROR";
  snapshot: {
    learnerFullName: string;
    learnerLmsId: string;
    courseTitle: { en: string; si?: string; ta?: string };
    bestMcqScorePct?: number;
    practicalGrade?: string;
    completedAt: Date;
  };
  issuedAt: Date;
}

function formatCertificateId(seq: number): string {
  return `CERT-${String(seq).padStart(6, "0")}`;
}

/**
 * Idempotent certificate issuer: guarantees at most ONE certificate per completed enrollment.
 */
async function issueCertificateIdempotent(enrollment: EnrollmentDoc): Promise<CertificateDoc> {
  const certsCol = await getCollection<CertificateDoc>("certificates");
  const enrollmentId = enrollment._id!.toHexString();

  const existing = await certsCol.findOne({ enrollmentId });
  if (existing) return existing;

  const snap = enrollment.completionSnapshot;
  if (!snap) {
    throw new AuthError("Cannot issue certificate without completion snapshot.", 500, "INTERNAL");
  }

  const seq = await nextSequence("cert_id");
  const certificateId = formatCertificateId(seq);
  const now = new Date();

  const doc: CertificateDoc = {
    certificateId,
    enrollmentId,
    userId: enrollment.userId,
    courseId: enrollment.courseId,
    courseCode: enrollment.courseCode,
    courseVersionNumber: enrollment.courseVersionNumber,
    status: "ISSUED",
    snapshot: {
      learnerFullName: snap.learnerFullName,
      learnerLmsId: snap.learnerLmsId,
      courseTitle: snap.courseTitle,
      bestMcqScorePct: snap.bestMcqScorePct,
      practicalGrade: snap.practicalGrade,
      completedAt: snap.completedAt,
    },
    issuedAt: now,
  };

  try {
    const res = await certsCol.insertOne(doc);
    const created = { ...doc, _id: res.insertedId };

    await emitDomainEvent({
      type: "certificate.issued",
      idempotencyKey: `cert_issued:${enrollmentId}`,
      recipientUserId: enrollment.userId,
      resourceId: certificateId,
      payload: { enrollmentId, courseCode: enrollment.courseCode },
    });

    return created;
  } catch {
    // Handle concurrent duplicate race gracefully via unique index on enrollmentId
    const raced = await certsCol.findOne({ enrollmentId });
    if (raced) return raced;
    throw new AuthError("Failed to issue certificate.", 500, "CERT_ISSUE_ERROR");
  }
}

/**
 * Centralized Server-Side 4-Gate Completion State Machine.
 */
export async function decideFinalCourseCompletion(
  actor: AuthActor,
  enrollmentId: string,
  input: z.infer<typeof finalApprovalSchema>
) {
  if (actor.role !== "SUPERVISOR" && actor.role !== "SUPER_ADMIN") {
    throw new AuthError(
      "Forbidden: only scoped Supervisors or Super Admins may grant final completion approval.",
      403,
      "FORBIDDEN"
    );
  }
  if (!ObjectId.isValid(enrollmentId)) {
    throw new AuthError("Invalid enrollment ID.", 400, "INVALID_ID");
  }

  const [enrollmentsCol, usersCol, coursesCol, approvalsCol, attemptsCol, practicalCol] =
    await Promise.all([
      getCollection<EnrollmentDoc>("enrollments"),
      getCollection<UserDoc>("users"),
      getCollection<CourseDoc>("courses"),
      getCollection<CompletionApprovalDoc>("completionApprovals"),
      getCollection<ExamAttemptDoc>("examAttempts"),
      getCollection<PracticalSubmissionDoc>("practicalSubmissions"),
    ]);

  const enrollment = await enrollmentsCol.findOne({ _id: new ObjectId(enrollmentId) });
  if (!enrollment) throw new AuthError("Enrollment not found.", 404, "NOT_FOUND");
  if (enrollment.status === "COMPLETED") {
    throw new AuthError("Enrollment is already completed.", 409, "ALREADY_COMPLETED");
  }

  const [learner, course] = await Promise.all([
    usersCol.findOne({ _id: new ObjectId(enrollment.userId) }),
    coursesCol.findOne({ _id: new ObjectId(enrollment.courseId) }),
  ]);
  if (!learner || !course) throw new AuthError("Learner or course not found.", 404, "NOT_FOUND");

  // Strict scope or active non-expired delegation check
  const { delegationId } = await assertScopedAccess(actor, {
    departmentId: learner.placement.departmentId,
    teamId: learner.placement.teamId,
    partnerGroupId: learner.placement.partnerGroupId,
    batchId: learner.placement.batchId,
  });

  const now = new Date();

  if (input.decision === "REJECT") {
    await approvalsCol.insertOne({
      enrollmentId,
      userId: enrollment.userId,
      supervisorId: actor.userId,
      delegationId,
      decision: "REJECT",
      comments: input.comments,
      gateSnapshot: enrollment.gateStatus,
      decidedAt: now,
    });

    await enrollmentsCol.updateOne(
      { _id: enrollment._id, status: { $ne: "COMPLETED" } },
      { $set: { status: "REMEDIATION_REQUIRED", updatedAt: now } }
    );

    await writeAuditLog({
      actorId: actor.userId,
      actorRole: actor.role,
      action: "completion.rejected",
      resourceType: "enrollment",
      resourceId: enrollmentId,
      reason: input.comments,
      delegationId,
    });

    await emitDomainEvent({
      type: "completion.rejected",
      idempotencyKey: `comp_reject:${enrollmentId}:${now.getTime()}`,
      recipientUserId: enrollment.userId,
      resourceId: enrollmentId,
      payload: { comments: input.comments },
    });

    return { enrollmentId, status: "REMEDIATION_REQUIRED" as const };
  }

  // APPROVE: Enforce all 3 prior gates authoritatively on the server
  const g = enrollment.gateStatus;
  if (!g.videoPassed || !g.mcqPassed || !g.practicalPassed) {
    const missing: string[] = [];
    if (!g.videoPassed) missing.push("Required videos >= 90%");
    if (!g.mcqPassed) missing.push("MCQ pass");
    if (!g.practicalPassed) missing.push("Practical pass");
    throw new AuthError(
      `Cannot approve completion; mandatory gates incomplete: ${missing.join(", ")}.`,
      400,
      "GATES_INCOMPLETE"
    );
  }

  // Gather historical marks/grade for immutable completion snapshot
  const passedAttempts = await attemptsCol
    .find({ enrollmentId, passed: true })
    .sort({ scorePct: -1 })
    .limit(1)
    .toArray();
  const passedPracticals = await practicalCol
    .find({ enrollmentId, status: "PASSED" })
    .sort({ updatedAt: -1 })
    .limit(1)
    .toArray();
  const latestEval = passedPracticals[0]?.evaluations.at(-1);

  const completionSnapshot: NonNullable<EnrollmentDoc["completionSnapshot"]> = {
    learnerFullName: learner.profile.fullName,
    learnerLmsId: learner.lmsId,
    courseTitle: course.title,
    courseVersionNumber: enrollment.courseVersionNumber,
    bestMcqScorePct: passedAttempts[0]?.scorePct,
    practicalGrade: latestEval?.grade,
    approvedBySupervisorId: actor.userId,
    delegationId,
    completedAt: now,
  };

  // Atomic conditional state transition to prevent race conditions
  const completedEnrollment = await enrollmentsCol.findOneAndUpdate(
    { _id: enrollment._id, status: { $ne: "COMPLETED" } },
    {
      $set: {
        status: "COMPLETED",
        "gateStatus.supervisorApproved": true,
        completedAt: now,
        completionSnapshot,
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  if (!completedEnrollment) {
    throw new AuthError("Enrollment was already completed concurrently.", 409, "ALREADY_COMPLETED");
  }

  await approvalsCol.insertOne({
    enrollmentId,
    userId: enrollment.userId,
    supervisorId: actor.userId,
    delegationId,
    decision: "APPROVE",
    comments: input.comments,
    gateSnapshot: completedEnrollment.gateStatus,
    decidedAt: now,
  });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "completion.approved",
    resourceType: "enrollment",
    resourceId: enrollmentId,
    reason: input.comments,
    delegationId,
    metadata: { courseCode: course.code, versionNumber: enrollment.courseVersionNumber },
  });

  await emitDomainEvent({
    type: "completion.approved",
    idempotencyKey: `comp_approve:${enrollmentId}`,
    recipientUserId: enrollment.userId,
    resourceId: enrollmentId,
    payload: { courseCode: course.code },
  });

  const certificate = await issueCertificateIdempotent(completedEnrollment);

  return {
    enrollmentId,
    status: "COMPLETED" as const,
    certificateId: certificate.certificateId,
  };
}

export async function listCertificatesForActor(actor: AuthActor) {
  const certsCol = await getCollection<CertificateDoc>("certificates");
  const filter =
    actor.role === "SUPER_ADMIN" || actor.role === "ADMIN"
      ? {}
      : { userId: actor.userId };
  return certsCol.find(filter).sort({ issuedAt: -1 }).limit(100).toArray();
}

export async function renderAuthorizedCertificatePdf(
  actor: AuthActor,
  certificateId: string
): Promise<{ pdfBytes: Uint8Array; filename: string }> {
  const [certsCol, usersCol] = await Promise.all([
    getCollection<CertificateDoc>("certificates"),
    getCollection<UserDoc>("users"),
  ]);

  const cert = await certsCol.findOne({ certificateId });
  if (!cert) throw new AuthError("Certificate not found.", 404, "NOT_FOUND");

  if (cert.userId !== actor.userId) {
    const learner = await usersCol.findOne({ _id: new ObjectId(cert.userId) });
    if (!learner) throw new AuthError("Forbidden.", 403, "FORBIDDEN");
    await assertScopedAccess(actor, {
      departmentId: learner.placement.departmentId,
      teamId: learner.placement.teamId,
      partnerGroupId: learner.placement.partnerGroupId,
      batchId: learner.placement.batchId,
    });
  }

  const pdfBytes = await generateCertificatePdfBytes({
    certificateId: cert.certificateId,
    learnerFullName: cert.snapshot.learnerFullName,
    learnerLmsId: cert.snapshot.learnerLmsId,
    courseCode: cert.courseCode,
    courseTitleEn: cert.snapshot.courseTitle.en,
    courseVersionNumber: cert.courseVersionNumber,
    completedAtIso: cert.snapshot.completedAt.toISOString(),
    bestMcqScorePct: cert.snapshot.bestMcqScorePct,
    practicalGrade: cert.snapshot.practicalGrade,
    isPlaceholderTemplate: true,
  });

  return {
    pdfBytes,
    filename: `${cert.certificateId}-${cert.courseCode}.pdf`,
  };
}
