import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import { localizedStringSchema } from "@/modules/content/service";

export const essayQuestionSchema = z.object({
  id: z.string().trim().min(1),
  prompt: localizedStringSchema,
  maxMarks: z.number().int().min(1).max(100).default(10),
});

export const createEssayBankSchema = z
  .object({
    courseId: z.string().trim().min(1).optional(),
    levelCode: z.string().trim().min(1).max(40).optional(),
    instructions: z.string().trim().max(1000).optional(),
    passMarks: z.number().int().min(1).max(1000).default(5),
    questions: z.array(essayQuestionSchema).min(1),
  })
  .strict()
  .refine((v) => Boolean(v.courseId || v.levelCode), {
    message: "Either levelCode or courseId is required.",
    path: ["levelCode"],
  });

export const submitEssaySchema = z
  .object({
    essayBankId: z.string().trim().min(1),
    answers: z
      .array(
        z.object({
          questionId: z.string().trim().min(1),
          answerText: z.string().trim().min(1, "Answer cannot be empty.").max(5000),
        })
      )
      .min(1),
  })
  .strict();

export const gradeEssaySchema = z
  .object({
    awardedMarks: z.number().min(0).max(1000),
    passed: z.boolean(),
    feedback: z.string().trim().min(2).max(2000),
  })
  .strict();

export interface EssayBankDoc {
  _id?: ObjectId;
  courseId?: string;
  levelCode?: string;
  versionNumber: number;
  active: boolean;
  instructions?: string;
  passMarks: number;
  totalMaxMarks: number;
  questions: z.infer<typeof essayQuestionSchema>[];
  createdBy: string;
  createdAt: Date;
}

export interface EssaySubmissionDoc {
  _id?: ObjectId;
  essayBankId: string;
  courseId: string;
  userId: string;
  learnerLmsId: string;
  learnerFullName: string;
  answers: Array<{ questionId: string; answerText: string }>;
  status: "SUBMITTED" | "GRADED";
  totalMaxMarks: number;
  awardedMarks?: number;
  passed?: boolean;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: Date;
  submittedAt: Date;
}

export async function createEssayBank(
  actor: AuthActor,
  input: z.infer<typeof createEssayBankSchema>
) {
  assertPermission(actor, "courses:manage");
  if (input.courseId && !ObjectId.isValid(input.courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }

  const col = await getCollection<EssayBankDoc>("essayBanks");
  const scopeFilter = input.courseId
    ? { courseId: input.courseId }
    : { levelCode: input.levelCode };

  const latest = await col
    .find(scopeFilter)
    .sort({ versionNumber: -1 })
    .limit(1)
    .toArray();
  const nextVersion = (latest[0]?.versionNumber ?? 0) + 1;

  await col.updateMany(
    { ...scopeFilter, active: true },
    { $set: { active: false } }
  );

  const totalMaxMarks = input.questions.reduce((s, q) => s + q.maxMarks, 0);
  const doc: EssayBankDoc = {
    ...(input.courseId ? { courseId: input.courseId } : {}),
    ...(input.levelCode ? { levelCode: input.levelCode } : {}),
    versionNumber: nextVersion,
    active: true,
    instructions: input.instructions,
    passMarks: Math.min(input.passMarks, totalMaxMarks),
    totalMaxMarks,
    questions: input.questions,
    createdBy: actor.userId,
    createdAt: new Date(),
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.essay_bank_created",
    resourceType: "essayBank",
    resourceId: id,
    metadata: {
      courseId: input.courseId,
      levelCode: input.levelCode,
      versionNumber: nextVersion,
      totalMaxMarks,
    },
  });

  return { id, versionNumber: nextVersion, totalMaxMarks };
}

export async function listActiveEssayBanks() {
  const col = await getCollection<EssayBankDoc>("essayBanks");
  const docs = await col
    .find({ active: true })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  return docs.map((b) => ({
    id: b._id!.toHexString(),
    courseId: b.courseId,
    levelCode: b.levelCode,
    versionNumber: b.versionNumber,
    instructions: b.instructions,
    passMarks: b.passMarks,
    totalMaxMarks: b.totalMaxMarks,
    questions: b.questions,
    createdAt: b.createdAt.toISOString(),
  }));
}

export async function submitEssayAnswers(
  actor: AuthActor,
  input: z.infer<typeof submitEssaySchema>
) {
  if (!ObjectId.isValid(input.essayBankId)) {
    throw new AuthError("Invalid essay bank ID.", 400, "INVALID_ID");
  }
  const [bankCol, subCol] = await Promise.all([
    getCollection<EssayBankDoc>("essayBanks"),
    getCollection<EssaySubmissionDoc>("essaySubmissions"),
  ]);

  const bank = await bankCol.findOne({ _id: new ObjectId(input.essayBankId) });
  if (!bank) throw new AuthError("Essay exam not found.", 404, "NOT_FOUND");

  const doc: EssaySubmissionDoc = {
    essayBankId: input.essayBankId,
    courseId: bank.courseId ?? bank.levelCode ?? "GENERAL",
    userId: actor.userId,
    learnerLmsId: actor.lmsId,
    learnerFullName: actor.fullName,
    answers: input.answers,
    status: "SUBMITTED",
    totalMaxMarks: bank.totalMaxMarks,
    submittedAt: new Date(),
  };

  const res = await subCol.insertOne(doc);
  return { id: res.insertedId.toHexString(), status: doc.status };
}

export async function listEssaySubmissionsForActor(actor: AuthActor) {
  const col = await getCollection<EssaySubmissionDoc>("essaySubmissions");
  const isReviewer =
    actor.role === "SUPER_ADMIN" ||
    actor.role === "ADMIN" ||
    actor.role === "SUPERVISOR";
  const filter = isReviewer ? {} : { userId: actor.userId };

  const docs = await col.find(filter).sort({ submittedAt: -1 }).limit(100).toArray();
  return docs.map((s) => ({
    id: s._id!.toHexString(),
    essayBankId: s.essayBankId,
    courseId: s.courseId,
    learnerLmsId: s.learnerLmsId,
    learnerFullName: s.learnerFullName,
    answers: s.answers,
    status: s.status,
    totalMaxMarks: s.totalMaxMarks,
    awardedMarks: s.awardedMarks,
    passed: s.passed,
    feedback: s.feedback,
    submittedAt: s.submittedAt.toISOString(),
  }));
}

export async function gradeEssaySubmission(
  actor: AuthActor,
  submissionId: string,
  input: z.infer<typeof gradeEssaySchema>
) {
  if (
    actor.role !== "SUPER_ADMIN" &&
    actor.role !== "ADMIN" &&
    actor.role !== "SUPERVISOR"
  ) {
    throw new AuthError("Forbidden: only reviewers can grade essay exams.", 403, "FORBIDDEN");
  }
  if (!ObjectId.isValid(submissionId)) {
    throw new AuthError("Invalid submission ID.", 400, "INVALID_ID");
  }

  const col = await getCollection<EssaySubmissionDoc>("essaySubmissions");
  const existing = await col.findOne({ _id: new ObjectId(submissionId) });
  if (!existing) throw new AuthError("Essay submission not found.", 404, "NOT_FOUND");
  if (input.awardedMarks > existing.totalMaxMarks) {
    throw new AuthError(
      `Awarded marks cannot exceed total max marks (${existing.totalMaxMarks}).`,
      400,
      "INVALID_MARKS"
    );
  }

  const now = new Date();
  await col.updateOne(
    { _id: existing._id },
    {
      $set: {
        status: "GRADED",
        awardedMarks: input.awardedMarks,
        passed: input.passed,
        feedback: input.feedback,
        gradedBy: actor.userId,
        gradedAt: now,
      },
    }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.essay_graded",
    resourceType: "essaySubmission",
    resourceId: submissionId,
    metadata: { awardedMarks: input.awardedMarks, passed: input.passed },
  });

  return { submissionId, status: "GRADED" as const, passed: input.passed };
}

export const updateEssayBankSchema = z
  .object({
    levelCode: z.string().trim().min(1).max(40).optional(),
    instructions: z.string().trim().max(1000).optional(),
    passMarks: z.number().int().min(1).max(1000).optional(),
    questions: z.array(essayQuestionSchema).min(1).optional(),
  })
  .strict();

export async function updateEssayBank(
  actor: AuthActor,
  bankId: string,
  input: z.infer<typeof updateEssayBankSchema>
) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(bankId)) {
    throw new AuthError("Invalid essay bank ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<EssayBankDoc>("essayBanks");
  const existing = await col.findOne({ _id: new ObjectId(bankId) });
  if (!existing) throw new AuthError("Essay paper not found.", 404, "NOT_FOUND");

  const nextQuestions = input.questions ?? existing.questions;
  const totalMaxMarks = nextQuestions.reduce((s, q) => s + q.maxMarks, 0);
  const nextPass = Math.min(input.passMarks ?? existing.passMarks, totalMaxMarks);

  await col.updateOne(
    { _id: existing._id },
    {
      $set: {
        ...(input.levelCode ? { levelCode: input.levelCode } : {}),
        ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
        passMarks: nextPass,
        totalMaxMarks,
        questions: nextQuestions,
      },
    }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.essay_bank_updated",
    resourceType: "essayBank",
    resourceId: bankId,
  });

  return { id: bankId, updated: true as const };
}

export async function deleteEssayBank(actor: AuthActor, bankId: string) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(bankId)) {
    throw new AuthError("Invalid essay bank ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<EssayBankDoc>("essayBanks");
  const res = await col.deleteOne({ _id: new ObjectId(bankId) });
  if (res.deletedCount === 0) {
    throw new AuthError("Essay paper not found.", 404, "NOT_FOUND");
  }
  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.essay_bank_deleted",
    resourceType: "essayBank",
    resourceId: bankId,
  });
  return { id: bankId, deleted: true as const };
}
