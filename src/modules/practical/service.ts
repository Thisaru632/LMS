import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { emitDomainEvent } from "@/modules/events/service";
import { AuthError, assertScopedAccess } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { UserDoc } from "@/modules/identity/service";
import type { CourseDoc } from "@/modules/content/service";
import {
  assertPrerequisitesSatisfied,
  type EnrollmentDoc,
} from "@/modules/assignments/service";

export const submitPracticalSchema = z
  .object({
    enrollmentId: z.string().trim().min(1),
    method: z.enum(["checklist", "evidence", "roleplay"]),
    notes: z.string().trim().max(2000).optional(),
    evidenceFileIds: z.array(z.string().trim().min(1)).max(5).default([]),
  })
  .strict();

export const evaluatePracticalSchema = z
  .object({
    criteriaScores: z
      .array(
        z.object({
          criterion: z.string().trim().min(1).max(200),
          passed: z.boolean(),
          score: z.number().min(0).max(100).optional(),
          remark: z.string().trim().max(500).optional(),
        })
      )
      .min(1),
    grade: z.string().trim().min(1).max(32),
    comments: z.string().trim().min(3).max(2000),
    passed: z.boolean(),
  })
  .strict();

export interface PracticalEvaluationRecord {
  evaluatorId: string;
  evaluatorRole: string;
  delegationId?: string;
  criteriaScores: z.infer<typeof evaluatePracticalSchema>["criteriaScores"];
  grade: string;
  comments: string;
  passed: boolean;
  evaluatedAt: Date;
}

export interface PracticalSubmissionDoc {
  _id?: ObjectId;
  enrollmentId: string;
  userId: string;
  courseId: string;
  courseVersionNumber: number;
  submissionNumber: number;
  method: "checklist" | "evidence" | "roleplay";
  notes?: string;
  evidenceFileIds: string[];
  status: "SUBMITTED" | "PASSED" | "REASSESSMENT_REQUIRED";
  evaluations: PracticalEvaluationRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export async function submitPracticalEvidence(
  actor: AuthActor,
  input: z.infer<typeof submitPracticalSchema>
) {
  if (!ObjectId.isValid(input.enrollmentId)) {
    throw new AuthError("Invalid enrollment ID.", 400, "INVALID_ID");
  }

  const [enrollmentsCol, coursesCol, practicalCol] = await Promise.all([
    getCollection<EnrollmentDoc>("enrollments"),
    getCollection<CourseDoc>("courses"),
    getCollection<PracticalSubmissionDoc>("practicalSubmissions"),
  ]);

  const enrollment = await enrollmentsCol.findOne({
    _id: new ObjectId(input.enrollmentId),
  });
  if (!enrollment) throw new AuthError("Enrollment not found.", 404, "NOT_FOUND");
  if (enrollment.userId !== actor.userId) {
    throw new AuthError("Forbidden: cannot submit practical for another learner.", 403, "FORBIDDEN");
  }

  const course = await coursesCol.findOne({ _id: new ObjectId(enrollment.courseId) });
  if (!course) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  await assertPrerequisitesSatisfied(actor.userId, course);

  const priorCount = await practicalCol.countDocuments({
    enrollmentId: input.enrollmentId,
  });
  const now = new Date();
  const doc: PracticalSubmissionDoc = {
    enrollmentId: input.enrollmentId,
    userId: actor.userId,
    courseId: enrollment.courseId,
    courseVersionNumber: enrollment.courseVersionNumber,
    submissionNumber: priorCount + 1,
    method: input.method,
    notes: input.notes,
    evidenceFileIds: input.evidenceFileIds,
    status: "SUBMITTED",
    evaluations: [],
    createdAt: now,
    updatedAt: now,
  };

  const res = await practicalCol.insertOne(doc);
  const id = res.insertedId.toHexString();

  await emitDomainEvent({
    type: "practical.submitted",
    idempotencyKey: `practical_submit:${id}`,
    recipientUserId: actor.userId,
    resourceId: id,
    payload: {
      enrollmentId: input.enrollmentId,
      submissionNumber: doc.submissionNumber,
      method: input.method,
    },
  });

  return { id, submissionNumber: doc.submissionNumber, status: doc.status };
}

export async function evaluatePracticalSubmission(
  actor: AuthActor,
  submissionId: string,
  input: z.infer<typeof evaluatePracticalSchema>
) {
  if (actor.role !== "SUPERVISOR" && actor.role !== "SUPER_ADMIN") {
    throw new AuthError(
      "Forbidden: only scoped Supervisors or Super Admins may evaluate practical assessments.",
      403,
      "FORBIDDEN"
    );
  }
  if (!ObjectId.isValid(submissionId)) {
    throw new AuthError("Invalid submission ID.", 400, "INVALID_ID");
  }

  const [practicalCol, usersCol, enrollmentsCol] = await Promise.all([
    getCollection<PracticalSubmissionDoc>("practicalSubmissions"),
    getCollection<UserDoc>("users"),
    getCollection<EnrollmentDoc>("enrollments"),
  ]);

  const submission = await practicalCol.findOne({ _id: new ObjectId(submissionId) });
  if (!submission) throw new AuthError("Practical submission not found.", 404, "NOT_FOUND");

  const learner = await usersCol.findOne({ _id: new ObjectId(submission.userId) });
  if (!learner) throw new AuthError("Learner not found.", 404, "NOT_FOUND");

  // Enforce strict organizational scope or active non-expired delegation
  const { delegationId } = await assertScopedAccess(actor, {
    departmentId: learner.placement.departmentId,
    teamId: learner.placement.teamId,
    partnerGroupId: learner.placement.partnerGroupId,
    batchId: learner.placement.batchId,
  });

  const now = new Date();
  const evalRecord: PracticalEvaluationRecord = {
    evaluatorId: actor.userId,
    evaluatorRole: actor.role,
    delegationId,
    criteriaScores: input.criteriaScores,
    grade: input.grade,
    comments: input.comments,
    passed: input.passed,
    evaluatedAt: now,
  };

  const nextStatus = input.passed ? "PASSED" : "REASSESSMENT_REQUIRED";

  // Append evaluation to preserve full reassessment history
  await practicalCol.updateOne(
    { _id: submission._id },
    {
      $set: { status: nextStatus, updatedAt: now },
      $push: { evaluations: evalRecord },
    }
  );

  await enrollmentsCol.updateOne(
    { _id: new ObjectId(submission.enrollmentId) },
    {
      $set: {
        "gateStatus.practicalPassed": input.passed,
        updatedAt: now,
      },
    }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "practical.evaluated",
    resourceType: "practicalSubmission",
    resourceId: submissionId,
    delegationId,
    metadata: {
      enrollmentId: submission.enrollmentId,
      passed: input.passed,
      grade: input.grade,
    },
  });

  await emitDomainEvent({
    type: "practical.evaluated",
    idempotencyKey: `practical_eval:${submissionId}:${now.getTime()}`,
    recipientUserId: submission.userId,
    resourceId: submissionId,
    payload: { passed: input.passed, grade: input.grade },
  });

  return { submissionId, status: nextStatus, passed: input.passed, delegationId };
}
