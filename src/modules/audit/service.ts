import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db";
import { sha256Hex } from "@/lib/crypto";

export interface AuditLogDoc {
  _id?: ObjectId;
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  delegationId?: string;
  metadata?: Record<string, unknown>;
  prevEventHash: string;
  eventHash: string;
  createdAt: Date;
}

export async function writeAuditLog(input: {
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  delegationId?: string;
  metadata?: Record<string, unknown>;
}): Promise<AuditLogDoc> {
  const col = await getCollection<AuditLogDoc>("auditLogs");
  const last = await col
    .find({}, { sort: { createdAt: -1, _id: -1 }, limit: 1 })
    .toArray();
  const prevEventHash = last[0]?.eventHash ?? "GENESIS";

  const createdAt = new Date();
  const canonicalPayload = JSON.stringify({
    actorId: input.actorId,
    actorRole: input.actorRole,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    reason: input.reason ?? null,
    delegationId: input.delegationId ?? null,
    metadata: input.metadata ?? null,
    prevEventHash,
    createdAt: createdAt.toISOString(),
  });

  const eventHash = sha256Hex(canonicalPayload);
  const doc: AuditLogDoc = {
    ...input,
    prevEventHash,
    eventHash,
    createdAt,
  };

  const inserted = await col.insertOne(doc);
  return { ...doc, _id: inserted.insertedId };
}

export async function listAuditLogs(options: {
  action?: string;
  resourceType?: string;
  page?: number;
  limit?: number;
}) {
  const col = await getCollection<AuditLogDoc>("auditLogs");
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 25));
  const filter: Record<string, unknown> = {};
  if (options.action) filter.action = options.action;
  if (options.resourceType) filter.resourceType = options.resourceType;

  const [items, total] = await Promise.all([
    col
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    col.countDocuments(filter),
  ]);

  return { items, total, page, limit };
}
