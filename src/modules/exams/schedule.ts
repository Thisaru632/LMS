import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";

export const createExamScheduleSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    levelCode: z.string().trim().min(1).max(40),
    mcqBankIds: z.array(z.string().trim().min(1)).default([]),
    essayBankIds: z.array(z.string().trim().min(1)).default([]),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
  })
  .strict()
  .refine((v) => v.mcqBankIds.length > 0 || v.essayBankIds.length > 0, {
    message: "Select at least one MCQ bundle or Essay paper.",
    path: ["mcqBankIds"],
  })
  .refine((v) => new Date(v.endAt).getTime() > new Date(v.startAt).getTime(), {
    message: "End time must be after start time.",
    path: ["endAt"],
  });

export interface ExamScheduleDoc {
  _id?: ObjectId;
  title: string;
  levelCode: string;
  mcqBankId?: string;
  essayBankId?: string;
  mcqBankIds?: string[];
  essayBankIds?: string[];
  startAt: Date;
  endAt: Date;
  createdBy: string;
  createdAt: Date;
}

export async function createExamSchedule(
  actor: AuthActor,
  input: z.infer<typeof createExamScheduleSchema>
) {
  assertPermission(actor, "courses:manage");
  const col = await getCollection<ExamScheduleDoc>("examSchedules");
  const doc: ExamScheduleDoc = {
    title: input.title,
    levelCode: input.levelCode,
    mcqBankIds: input.mcqBankIds,
    essayBankIds: input.essayBankIds,
    startAt: new Date(input.startAt),
    endAt: new Date(input.endAt),
    createdBy: actor.userId,
    createdAt: new Date(),
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.schedule_created",
    resourceType: "examSchedule",
    resourceId: id,
    metadata: {
      levelCode: input.levelCode,
      mcqBankCount: input.mcqBankIds.length,
      essayBankCount: input.essayBankIds.length,
      startAt: input.startAt,
    },
  });

  return { id, ...doc };
}

export async function listExamSchedules() {
  const col = await getCollection<ExamScheduleDoc>("examSchedules");
  const docs = await col.find({}).sort({ startAt: 1 }).limit(100).toArray();
  return docs.map((s) => ({
    id: s._id!.toHexString(),
    title: s.title,
    levelCode: s.levelCode,
    mcqBankIds: s.mcqBankIds ?? (s.mcqBankId ? [s.mcqBankId] : []),
    essayBankIds: s.essayBankIds ?? (s.essayBankId ? [s.essayBankId] : []),
    startAt: s.startAt.toISOString(),
    endAt: s.endAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
  }));
}

export async function deleteExamSchedule(actor: AuthActor, scheduleId: string) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(scheduleId)) {
    throw new AuthError("Invalid schedule ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<ExamScheduleDoc>("examSchedules");
  const res = await col.deleteOne({ _id: new ObjectId(scheduleId) });
  if (res.deletedCount === 0) {
    throw new AuthError("Scheduled exam not found.", 404, "NOT_FOUND");
  }
  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "exam.schedule_deleted",
    resourceType: "examSchedule",
    resourceId: scheduleId,
  });
  return { id: scheduleId, deleted: true as const };
}
