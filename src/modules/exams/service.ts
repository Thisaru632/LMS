import crypto from "crypto";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { emitDomainEvent } from "@/modules/events/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import { localizedStringSchema, type CourseDoc } from "@/modules/content/service";
import {
  assertPrerequisitesSatisfied,
  type EnrollmentDoc,
} from "@/modules/assignments/service";

export const questionItemSchema = z.object({
  id: z.string().trim().min(1),
  stem: localizedStringSchema,
  options: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        label: localizedStringSchema,
      })
    )
    .min(2)
    .max(6),
  correctOptionId: z.string().trim().min(1),
  points: z.number().int().min(1).max(20).default(1),
});

export const createQuestionBankSchema = z
  .object({
    courseId: z.string().trim().min(1).optional(),
    levelCode: z.string().trim().min(1).max(40).optional(),
    questionCountPerAttempt: z.number().int().min(1).max(100),
    isTestPlaceholder: z.boolean().default(false),
    questions: z.array(questionItemSchema).min(1),
  })
  .strict()
  .refine((v) => Boolean(v.courseId || v.levelCode), {
    message: "Either levelCode or courseId is required.",
    path: ["levelCode"],
  })
  .refine((v) => v.questions.length >= v.questionCountPerAttempt, {
    message: "Bank must have at least questionCountPerAttempt questions.",
    path: ["questionCountPerAttempt"],
  });

export const grantExtraAttemptSchema = z
  .object({
    extraAttempts: z.number().int().min(1).max(5),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export interface QuestionBankDoc {
  _id?: ObjectId;
  courseId?: string;
  levelCode?: string;
  versionNumber: number;
  active: boolean;
  questionCountPerAttempt: number;
  isTestPlaceholder: boolean;
  questions: z.infer<typeof questionItemSchema>[];
  createdBy: string;
  createdAt: Date;
}

export interface ExamAttemptDoc {
  _id?: ObjectId;
  enrollmentId: string;
  userId: string;
  courseId: string;
  courseVersionNumber: number;
  questionBankId: string;
  questionBankVersion: number;
  attemptNumber: number;
  selectedQuestionIds: string[];
  answers: Record<string, string>;
  status: "IN_PROGRESS" | "SUBMITTED" | "EXPIRED_AUTO_SUBMITTED";
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
  earnedPoints?: number;
  totalPoints?: number;
  scorePct?: number;
  passed?: boolean;
}

function selectRandomQuestions<T>(items: T[], count: number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** Strips correctOptionId before returning questions to learner client. */
function toLearnerSafeQuestions(
  bank: QuestionBankDoc,
  selectedIds: string[]
) {
  const map = new Map(bank.questions.map((q) => [q.id, q]));
  return selectedIds
    .map((id) => map.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => ({
      id: q.id,
      stem: q.stem,
      // No answer-option shuffling in initial scope per spec
      options: q.options,
      points: q.points,
    }));
}

export async function createQuestionBank(
  actor: AuthActor,
  input: z.infer<typeof createQuestionBankSchema>
) {
  assertPermission(actor, "courses:manage");
  if (input.courseId && !ObjectId.isValid(input.courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }

  for (const q of input.questions) {
    if (!q.options.some((o) => o.id === q.correctOptionId)) {
      throw new AuthError(
        `Question '${q.id}' correctOptionId does not match any option.`,
        400,
        "INVALID_QUESTION"
      );
    }
  }

  const bankCol = await getCollection<QuestionBankDoc>("questionBanks");
  const scopeFilter = input.courseId
    ? { courseId: input.courseId }
    : { levelCode: input.levelCode };

  const latest = await bankCol
    .find(scopeFilter)
    .sort({ versionNumber: -1 })
    .limit(1)
    .toArray();
  const nextVersion = (latest[0]?.versionNumber ?? 0) + 1;

  // Deactivate prior active bank versions while keeping them immutable for historical attempts
  await bankCol.updateMany(
    { ...scopeFilter, active: true },
    { $set: { active: false } }
  );

  const doc: QuestionBankDoc = {
    ...(input.courseId ? { courseId: input.courseId } : {}),
    ...(input.levelCode ? { levelCode: input.levelCode } : {}),
    versionNumber: nextVersion,
    active: true,
    questionCountPerAttempt: input.questionCountPerAttempt,
    isTestPlaceholder: input.isTestPlaceholder,
    questions: input.questions,
    createdBy: actor.userId,
    createdAt: new Date(),
  };

  const res = await bankCol.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.question_bank_created",
    resourceType: "questionBank",
    resourceId: id,
    metadata: {
      courseId: input.courseId,
      levelCode: input.levelCode,
      versionNumber: nextVersion,
    },
  });

  return { id, versionNumber: nextVersion };
}

export async function listQuestionBanksSummary(actor: AuthActor) {
  assertPermission(actor, "courses:manage");
  const bankCol = await getCollection<QuestionBankDoc>("questionBanks");
  const docs = await bankCol
    .find({ active: true })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  return docs.map((b) => ({
    id: b._id!.toHexString(),
    courseId: b.courseId,
    levelCode: b.levelCode,
    versionNumber: b.versionNumber,
    questionCountPerAttempt: b.questionCountPerAttempt,
    totalQuestions: b.questions.length,
    questions: b.questions,
    createdAt: b.createdAt.toISOString(),
  }));
}

export const updateQuestionBankSchema = z
  .object({
    levelCode: z.string().trim().min(1).max(40).optional(),
    questionCountPerAttempt: z.number().int().min(1).max(100).optional(),
    questions: z.array(questionItemSchema).min(1).optional(),
  })
  .strict();

export async function updateQuestionBank(
  actor: AuthActor,
  bankId: string,
  input: z.infer<typeof updateQuestionBankSchema>
) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(bankId)) {
    throw new AuthError("Invalid question bank ID.", 400, "INVALID_ID");
  }
  const bankCol = await getCollection<QuestionBankDoc>("questionBanks");
  const existing = await bankCol.findOne({ _id: new ObjectId(bankId) });
  if (!existing) throw new AuthError("Question bank not found.", 404, "NOT_FOUND");

  const nextQuestions = input.questions ?? existing.questions;
  for (const q of nextQuestions) {
    if (!q.options.some((o) => o.id === q.correctOptionId)) {
      throw new AuthError(
        `Question '${q.id}' correctOptionId does not match any option.`,
        400,
        "INVALID_QUESTION"
      );
    }
  }
  const nextCount = Math.min(
    input.questionCountPerAttempt ?? existing.questionCountPerAttempt,
    nextQuestions.length
  );

  await bankCol.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...(input.levelCode ? { levelCode: input.levelCode } : {}),
        questionCountPerAttempt: nextCount,
        questions: nextQuestions,
      },
    }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.question_bank_updated",
    resourceType: "questionBank",
    resourceId: bankId,
  });

  return { id: bankId, updated: true as const };
}

export async function deleteQuestionBank(actor: AuthActor, bankId: string) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(bankId)) {
    throw new AuthError("Invalid question bank ID.", 400, "INVALID_ID");
  }
  const bankCol = await getCollection<QuestionBankDoc>("questionBanks");
  const res = await bankCol.deleteOne({ _id: new ObjectId(bankId) });
  if (res.deletedCount === 0) {
    throw new AuthError("Question bank not found.", 404, "NOT_FOUND");
  }
  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.question_bank_deleted",
    resourceType: "questionBank",
    resourceId: bankId,
  });
  return { id: bankId, deleted: true as const };
}

export async function startExamAttempt(actor: AuthActor, enrollmentId: string) {
  if (!ObjectId.isValid(enrollmentId)) {
    throw new AuthError("Invalid enrollment ID.", 400, "INVALID_ID");
  }

  const [enrollmentsCol, coursesCol, bankCol, attemptsCol] = await Promise.all([
    getCollection<EnrollmentDoc>("enrollments"),
    getCollection<CourseDoc>("courses"),
    getCollection<QuestionBankDoc>("questionBanks"),
    getCollection<ExamAttemptDoc>("examAttempts"),
  ]);

  const enrollment = await enrollmentsCol.findOne({ _id: new ObjectId(enrollmentId) });
  if (!enrollment) throw new AuthError("Enrollment not found.", 404, "NOT_FOUND");
  if (enrollment.userId !== actor.userId) {
    throw new AuthError("Forbidden: cannot start another learner's exam.", 403, "FORBIDDEN");
  }

  const course = await coursesCol.findOne({ _id: new ObjectId(enrollment.courseId) });
  if (!course) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  await assertPrerequisitesSatisfied(actor.userId, course);

  // Enforce Gate 1 before starting MCQ exam
  if (!enrollment.gateStatus.videoPassed) {
    throw new AuthError(
      "Required training videos must reach at least 90% viewing coverage before starting the MCQ exam.",
      403,
      "VIDEO_GATE_INCOMPLETE"
    );
  }

  const now = new Date();
  // Resume existing valid IN_PROGRESS attempt if present
  const existingInProgress = await attemptsCol.findOne({
    enrollmentId,
    status: "IN_PROGRESS",
  });
  if (existingInProgress) {
    if (existingInProgress.expiresAt > now) {
      const pinnedBank = await bankCol.findOne({
        _id: new ObjectId(existingInProgress.questionBankId),
      });
      if (!pinnedBank) throw new AuthError("Pinned question bank missing.", 500, "INTERNAL");
      return {
        attemptId: existingInProgress._id!.toHexString(),
        attemptNumber: existingInProgress.attemptNumber,
        startedAt: existingInProgress.startedAt,
        expiresAt: existingInProgress.expiresAt,
        savedAnswers: existingInProgress.answers,
        questions: toLearnerSafeQuestions(
          pinnedBank,
          existingInProgress.selectedQuestionIds
        ),
        resumed: true,
      };
    } else {
      // Auto-finalize expired attempt before checking remaining attempts
      await submitExamAttempt(actor, existingInProgress._id!.toHexString(), existingInProgress.answers);
    }
  }

  const totalAttempts = await attemptsCol.countDocuments({ enrollmentId });
  const maxAllowed =
    course.gatesConfig.mcqMaxAttempts + (enrollment.extraExamAttemptsGranted ?? 0);
  if (totalAttempts >= maxAllowed) {
    throw new AuthError(
      `Maximum exam attempts (${maxAllowed}) reached. Contact an Admin to request an extra attempt.`,
      403,
      "ATTEMPT_LIMIT_REACHED"
    );
  }

  const activeBank = await bankCol.findOne({
    courseId: enrollment.courseId,
    active: true,
  });
  if (!activeBank) {
    throw new AuthError("No active question bank configured for this course.", 400, "NO_QUESTION_BANK");
  }

  const selected = selectRandomQuestions(
    activeBank.questions,
    activeBank.questionCountPerAttempt
  );
  const selectedIds = selected.map((q) => q.id);
  const expiresAt = new Date(
    now.getTime() + course.gatesConfig.mcqTimeLimitMinutes * 60 * 1000
  );

  const attemptDoc: ExamAttemptDoc = {
    enrollmentId,
    userId: actor.userId,
    courseId: enrollment.courseId,
    courseVersionNumber: enrollment.courseVersionNumber,
    questionBankId: activeBank._id!.toHexString(),
    questionBankVersion: activeBank.versionNumber,
    attemptNumber: totalAttempts + 1,
    selectedQuestionIds: selectedIds,
    answers: {},
    status: "IN_PROGRESS",
    startedAt: now,
    expiresAt,
  };

  let insertedId: ObjectId;
  try {
    const res = await attemptsCol.insertOne(attemptDoc);
    insertedId = res.insertedId;
  } catch {
    // Unique index (enrollmentId, attemptNumber) prevents concurrent attempt-limit bypass
    throw new AuthError("Concurrent exam start detected. Please retry.", 409, "CONCURRENT_START");
  }

  return {
    attemptId: insertedId.toHexString(),
    attemptNumber: attemptDoc.attemptNumber,
    startedAt: attemptDoc.startedAt,
    expiresAt: attemptDoc.expiresAt,
    savedAnswers: {},
    questions: toLearnerSafeQuestions(activeBank, selectedIds),
    resumed: false,
  };
}

export async function saveExamDraftAnswers(
  actor: AuthActor,
  attemptId: string,
  answers: Record<string, string>
) {
  if (!ObjectId.isValid(attemptId)) {
    throw new AuthError("Invalid attempt ID.", 400, "INVALID_ID");
  }
  const attemptsCol = await getCollection<ExamAttemptDoc>("examAttempts");
  const now = new Date();
  const updated = await attemptsCol.findOneAndUpdate(
    {
      _id: new ObjectId(attemptId),
      userId: actor.userId,
      status: "IN_PROGRESS",
      expiresAt: { $gt: now },
    },
    { $set: { answers } },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new AuthError("Exam attempt is no longer active or has expired.", 409, "ATTEMPT_CLOSED");
  }
  return { ok: true, savedCount: Object.keys(answers).length };
}

export async function submitExamAttempt(
  actor: AuthActor,
  attemptId: string,
  submittedAnswers: Record<string, string>
) {
  if (!ObjectId.isValid(attemptId)) {
    throw new AuthError("Invalid attempt ID.", 400, "INVALID_ID");
  }
  const [attemptsCol, bankCol, coursesCol, enrollmentsCol] = await Promise.all([
    getCollection<ExamAttemptDoc>("examAttempts"),
    getCollection<QuestionBankDoc>("questionBanks"),
    getCollection<CourseDoc>("courses"),
    getCollection<EnrollmentDoc>("enrollments"),
  ]);

  const attempt = await attemptsCol.findOne({ _id: new ObjectId(attemptId) });
  if (!attempt) throw new AuthError("Exam attempt not found.", 404, "NOT_FOUND");
  if (attempt.userId !== actor.userId) {
    throw new AuthError("Forbidden: cannot submit another learner's attempt.", 403, "FORBIDDEN");
  }
  if (attempt.status !== "IN_PROGRESS") {
    throw new AuthError("Exam attempt has already been submitted.", 409, "ALREADY_SUBMITTED");
  }

  const [bank, course] = await Promise.all([
    bankCol.findOne({ _id: new ObjectId(attempt.questionBankId) }),
    coursesCol.findOne({ _id: new ObjectId(attempt.courseId) }),
  ]);
  if (!bank || !course) throw new AuthError("Exam definition missing.", 500, "INTERNAL");

  const now = new Date();
  const isExpired = now.getTime() > attempt.expiresAt.getTime();
  // On expiry, score only previously saved valid answers (policy: server-authoritative deadline)
  const finalAnswers = isExpired ? attempt.answers : submittedAnswers;

  const qMap = new Map(bank.questions.map((q) => [q.id, q]));
  let earnedPoints = 0;
  let totalPoints = 0;

  for (const qId of attempt.selectedQuestionIds) {
    const q = qMap.get(qId);
    if (!q) continue;
    totalPoints += q.points;
    const chosen = finalAnswers[qId];
    if (chosen && chosen === q.correctOptionId) {
      earnedPoints += q.points;
    }
  }

  const scorePct =
    totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 100).toFixed(2)) : 0;
  const passed = scorePct >= course.gatesConfig.mcqPassMarkPct;
  const nextStatus = isExpired ? "EXPIRED_AUTO_SUBMITTED" : "SUBMITTED";

  // Atomic conditional transition prevents double submission race
  const lockResult = await attemptsCol.findOneAndUpdate(
    { _id: attempt._id, status: "IN_PROGRESS" },
    {
      $set: {
        answers: finalAnswers,
        status: nextStatus,
        submittedAt: now,
        earnedPoints,
        totalPoints,
        scorePct,
        passed,
      },
    },
    { returnDocument: "after" }
  );
  if (!lockResult) {
    throw new AuthError("Exam attempt has already been submitted.", 409, "ALREADY_SUBMITTED");
  }

  // Policy: any valid passed attempt satisfies Gate 2; preserve all attempts
  if (passed) {
    await enrollmentsCol.updateOne(
      { _id: new ObjectId(attempt.enrollmentId) },
      { $set: { "gateStatus.mcqPassed": true, updatedAt: now } }
    );
  }

  await emitDomainEvent({
    type: "exam.submitted",
    idempotencyKey: `exam_submit:${attemptId}`,
    recipientUserId: actor.userId,
    resourceId: attemptId,
    payload: {
      enrollmentId: attempt.enrollmentId,
      attemptNumber: attempt.attemptNumber,
      scorePct,
      passed,
      status: nextStatus,
    },
  });

  // Answer-disclosure policy: return score/pass/retry guidance, NEVER answer keys
  return {
    attemptId,
    attemptNumber: attempt.attemptNumber,
    status: nextStatus,
    earnedPoints,
    totalPoints,
    scorePct,
    passMarkPct: course.gatesConfig.mcqPassMarkPct,
    passed,
    submittedAt: now,
  };
}

export async function grantExtraExamAttempts(
  actor: AuthActor,
  enrollmentId: string,
  input: z.infer<typeof grantExtraAttemptSchema>
) {
  assertPermission(actor, "users:manage");
  if (!ObjectId.isValid(enrollmentId)) {
    throw new AuthError("Invalid enrollment ID.", 400, "INVALID_ID");
  }

  const enrollmentsCol = await getCollection<EnrollmentDoc>("enrollments");
  const existing = await enrollmentsCol.findOne({ _id: new ObjectId(enrollmentId) });
  if (!existing) throw new AuthError("Enrollment not found.", 404, "NOT_FOUND");

  const originalExtra = existing.extraExamAttemptsGranted ?? 0;
  const newExtra = originalExtra + input.extraAttempts;

  await enrollmentsCol.updateOne(
    { _id: existing._id },
    { $set: { extraExamAttemptsGranted: newExtra, updatedAt: new Date() } }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.extra_attempts_granted",
    resourceType: "enrollment",
    resourceId: enrollmentId,
    reason: input.reason,
    metadata: {
      originalExtraAttempts: originalExtra,
      addedAttempts: input.extraAttempts,
      newExtraAttempts: newExtra,
    },
  });

  return { enrollmentId, originalExtra, newExtra };
}
