import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import { localizedStringSchema } from "./service";

export const createLearningPathSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/),
    title: localizedStringSchema,
    description: localizedStringSchema,
    courseCodes: z.array(z.string().trim().min(1)).default([]),
    isTestPlaceholder: z.boolean().default(false),
  })
  .strict();

export interface LearningPathDoc {
  _id?: ObjectId;
  code: string;
  title: { en: string; si?: string; ta?: string };
  description: { en: string; si?: string; ta?: string };
  courseCodes: string[];
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isTestPlaceholder: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function listLearningPaths(actor: AuthActor) {
  assertPermission(actor, "courses:read");
  const col = await getCollection<LearningPathDoc>("learningPaths");
  const filter: Partial<Pick<LearningPathDoc, "status">> =
    actor.role === "EMPLOYEE" || actor.role === "PARTNER_COORDINATOR"
      ? { status: "PUBLISHED" }
      : {};
  const docs = await col.find(filter).sort({ updatedAt: -1 }).limit(100).toArray();
  return docs.map((d) => ({
    id: d._id!.toHexString(),
    code: d.code,
    title: d.title,
    description: d.description,
    courseCodes: d.courseCodes,
    status: d.status,
    isTestPlaceholder: d.isTestPlaceholder,
  }));
}

export async function createLearningPath(
  actor: AuthActor,
  input: z.infer<typeof createLearningPathSchema>
) {
  assertPermission(actor, "courses:manage");
  const col = await getCollection<LearningPathDoc>("learningPaths");
  const dup = await col.findOne({ code: input.code });
  if (dup) {
    throw new AuthError(`Learning path '${input.code}' already exists.`, 409, "DUPLICATE_CODE");
  }
  const now = new Date();
  const doc: LearningPathDoc = {
    ...input,
    status: "DRAFT",
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };
  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "learning_path.created",
    resourceType: "learningPath",
    resourceId: id,
    metadata: { code: input.code },
  });

  return { id, ...doc };
}
