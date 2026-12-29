import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";

export const retentionCategorySchema = z.enum([
  "rejected_registrations",
  "suspended_users",
  "exam_attempts",
  "practical_evidence",
  "audit_logs",
]);

export const upsertRetentionPolicySchema = z
  .object({
    category: retentionCategorySchema,
    retentionDays: z.number().int().min(30).max(3650),
    autoPurgeEnabled: z.literal(false).default(false), // Phase 01: never auto-purge
    legalHoldActive: z.boolean().default(false),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const createDeleteRequestSchema = z
  .object({
    category: retentionCategorySchema,
    targetResourceId: z.string().trim().min(1),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export interface RetentionPolicyDoc {
  _id?: ObjectId;
  category: z.infer<typeof retentionCategorySchema>;
  retentionDays: number;
  autoPurgeEnabled: boolean;
  legalHoldActive: boolean;
  notes?: string;
  updatedBy: string;
  updatedAt: Date;
}

export interface RetentionDeleteRequestDoc {
  _id?: ObjectId;
  category: z.infer<typeof retentionCategorySchema>;
  targetResourceId: string;
  reason: string;
  status: "PENDING_REVIEW" | "BLOCKED_BY_HOLD" | "REJECTED" | "APPROVED_FOR_ARCHIVE";
  requestedBy: string;
  createdAt: Date;
}

export async function listRetentionPolicies(actor: AuthActor) {
  assertPermission(actor, "settings:manage");
  const col = await getCollection<RetentionPolicyDoc>("retentionPolicies");
  return col.find({}).sort({ category: 1 }).toArray();
}

export async function upsertRetentionPolicy(
  actor: AuthActor,
  input: z.infer<typeof upsertRetentionPolicySchema>
) {
  assertPermission(actor, "settings:manage");
  const col = await getCollection<RetentionPolicyDoc>("retentionPolicies");
  const now = new Date();
  await col.updateOne(
    { category: input.category },
    {
      $set: {
        retentionDays: input.retentionDays,
        autoPurgeEnabled: false,
        legalHoldActive: input.legalHoldActive,
        notes: input.notes,
        updatedBy: actor.userId,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "retention.policy_updated",
    resourceType: "retentionPolicy",
    resourceId: input.category,
    metadata: {
      retentionDays: input.retentionDays,
      legalHoldActive: input.legalHoldActive,
    },
  });

  return col.findOne({ category: input.category });
}

/**
 * Records a controlled archive/delete request.
 * Phase 01 strictly enforces NO permanent deletion and blocks requests when a legal/audit hold is active.
 */
export async function submitRetentionDeleteRequest(
  actor: AuthActor,
  input: z.infer<typeof createDeleteRequestSchema>
) {
  assertPermission(actor, "settings:manage");
  const [policyCol, reqCol] = await Promise.all([
    getCollection<RetentionPolicyDoc>("retentionPolicies"),
    getCollection<RetentionDeleteRequestDoc>("retentionDeleteRequests"),
  ]);

  const policy = await policyCol.findOne({ category: input.category });
  if (policy?.legalHoldActive) {
    throw new AuthError(
      `Deletion/archive request blocked: legal/audit hold is active for '${input.category}'.`,
      409,
      "LEGAL_HOLD_ACTIVE"
    );
  }

  const doc: RetentionDeleteRequestDoc = {
    category: input.category,
    targetResourceId: input.targetResourceId,
    reason: input.reason,
    status: "PENDING_REVIEW",
    requestedBy: actor.userId,
    createdAt: new Date(),
  };

  const res = await reqCol.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "retention.delete_request_submitted",
    resourceType: input.category,
    resourceId: input.targetResourceId,
    reason: input.reason,
  });

  return { id, ...doc };
}
