import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import {
  AuthError,
  assertPermission,
  type SupervisorDelegationDoc,
} from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";

export const ORG_ENTITY_TYPES = [
  "departments",
  "designations",
  "employeeLevels",
  "teams",
  "partnerGroups",
  "batches",
] as const;

export type OrgEntityType = (typeof ORG_ENTITY_TYPES)[number];

export const localizedTextSchema = z.object({
  en: z.string().trim().min(1).max(200),
  si: z.string().trim().max(200).optional(),
  ta: z.string().trim().max(200).optional(),
});

export const orgEntityInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Code must be uppercase letters, numbers, _ or -."),
    name: localizedTextSchema,
    sortOrder: z.number().int().min(0).max(1000).default(0),
    active: z.boolean().default(true),
    liveClassLanguage: z.enum(["en", "si", "ta"]).optional(),
  })
  .strict();

export const createDelegationSchema = z
  .object({
    fromSupervisorId: z.string().trim().min(1),
    toSupervisorId: z.string().trim().min(1),
    scopes: z.object({
      departmentIds: z.array(z.string()).optional(),
      teamIds: z.array(z.string()).optional(),
      partnerGroupIds: z.array(z.string()).optional(),
      batchIds: z.array(z.string()).optional(),
    }),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    reason: z.string().trim().min(5).max(500),
  })
  .strict()
  .refine((v) => new Date(v.endAt).getTime() > new Date(v.startAt).getTime(), {
    message: "endAt must be after startAt.",
    path: ["endAt"],
  })
  .refine((v) => v.fromSupervisorId !== v.toSupervisorId, {
    message: "Cannot delegate to the same supervisor.",
    path: ["toSupervisorId"],
  });

export interface OrgEntityDoc {
  _id?: ObjectId;
  code: string;
  name: { en: string; si?: string; ta?: string };
  sortOrder: number;
  active: boolean;
  liveClassLanguage?: "en" | "si" | "ta";
  createdAt: Date;
  updatedAt: Date;
}

export async function listOrgEntities(
  actor: AuthActor,
  entityType: OrgEntityType
) {
  assertPermission(actor, "org:read");
  const col = await getCollection<OrgEntityDoc>(entityType);
  const docs = await col.find({}).sort({ sortOrder: 1, code: 1 }).toArray();
  return docs.map((d) => ({
    id: d._id!.toHexString(),
    code: d.code,
    name: d.name,
    sortOrder: d.sortOrder,
    active: d.active,
    liveClassLanguage: d.liveClassLanguage,
  }));
}

export async function createOrgEntity(
  actor: AuthActor,
  entityType: OrgEntityType,
  input: z.infer<typeof orgEntityInputSchema>
) {
  assertPermission(actor, "org:manage");
  const col = await getCollection<OrgEntityDoc>(entityType);
  const existing = await col.findOne({ code: input.code });
  if (existing) {
    throw new AuthError(
      `${entityType} with code '${input.code}' already exists.`,
      409,
      "DUPLICATE_CODE"
    );
  }
  const now = new Date();
  const doc: OrgEntityDoc = {
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "org.entity_created",
    resourceType: entityType,
    resourceId: id,
    metadata: { code: input.code },
  });

  return { id, ...doc };
}

export const updateOrgEntitySchema = orgEntityInputSchema
  .omit({ code: true })
  .partial()
  .strict();

export async function updateOrgEntity(
  actor: AuthActor,
  entityType: OrgEntityType,
  id: string,
  input: z.infer<typeof updateOrgEntitySchema>
) {
  assertPermission(actor, "org:manage");
  if (!ObjectId.isValid(id)) {
    throw new AuthError("Invalid entity ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<OrgEntityDoc>(entityType);
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new AuthError("Organization entity not found.", 404, "NOT_FOUND");

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: input.active === false ? "org.entity_archived" : "org.entity_updated",
    resourceType: entityType,
    resourceId: id,
    metadata: { active: updated.active },
  });

  return {
    id: updated._id!.toHexString(),
    code: updated.code,
    name: updated.name,
    sortOrder: updated.sortOrder,
    active: updated.active,
    liveClassLanguage: updated.liveClassLanguage,
  };
}

export async function createSupervisorDelegation(
  actor: AuthActor,
  input: z.infer<typeof createDelegationSchema>
) {
  assertPermission(actor, "delegations:manage");
  const col = await getCollection<SupervisorDelegationDoc>("supervisorDelegations");
  const now = new Date();
  const doc: SupervisorDelegationDoc = {
    fromSupervisorId: input.fromSupervisorId,
    toSupervisorId: input.toSupervisorId,
    scopes: input.scopes,
    startAt: new Date(input.startAt),
    endAt: new Date(input.endAt),
    reason: input.reason,
    delegatedBy: actor.userId,
    revokedAt: null,
    createdAt: now,
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "delegation.created",
    resourceType: "supervisorDelegation",
    resourceId: id,
    reason: input.reason,
    metadata: {
      fromSupervisorId: input.fromSupervisorId,
      toSupervisorId: input.toSupervisorId,
      startAt: input.startAt,
      endAt: input.endAt,
    },
  });

  return { id, ...doc };
}

export async function revokeSupervisorDelegation(
  actor: AuthActor,
  delegationId: string,
  reason: string
) {
  assertPermission(actor, "delegations:manage");
  if (!ObjectId.isValid(delegationId)) {
    throw new AuthError("Invalid delegation ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<SupervisorDelegationDoc>("supervisorDelegations");
  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(delegationId), revokedAt: null },
    { $set: { revokedAt: now } },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new AuthError("Active delegation not found.", 404, "NOT_FOUND");
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "delegation.revoked",
    resourceType: "supervisorDelegation",
    resourceId: delegationId,
    reason,
  });

  return { id: delegationId, revokedAt: now };
}

export async function listSupervisorDelegations(actor: AuthActor) {
  assertPermission(actor, "delegations:read");
  const col = await getCollection<SupervisorDelegationDoc>("supervisorDelegations");
  const filter =
    actor.role === "SUPERVISOR"
      ? {
          $or: [
            { fromSupervisorId: actor.userId },
            { toSupervisorId: actor.userId },
          ],
        }
      : {};
  const docs = await col.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  return docs.map((d) => ({
    id: d._id!.toHexString(),
    fromSupervisorId: d.fromSupervisorId,
    toSupervisorId: d.toSupervisorId,
    scopes: d.scopes,
    startAt: d.startAt,
    endAt: d.endAt,
    reason: d.reason,
    delegatedBy: d.delegatedBy,
    revokedAt: d.revokedAt,
    createdAt: d.createdAt,
  }));
}
