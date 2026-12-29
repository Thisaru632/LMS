import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db";

export type DomainEventType =
  | "assignment.created"
  | "video.gate_completed"
  | "exam.submitted"
  | "practical.submitted"
  | "practical.evaluated"
  | "completion.approved"
  | "completion.rejected"
  | "certificate.issued";

export interface DomainEventDoc {
  _id?: ObjectId;
  type: DomainEventType;
  idempotencyKey: string;
  recipientUserId: string;
  resourceId: string;
  payload: Record<string, unknown>;
  /** Truthful status: Phase 03 scheduler consumes PENDING_DELIVERY events. */
  status: "PENDING_DELIVERY" | "DELIVERED" | "FAILED";
  createdAt: Date;
}

export async function emitDomainEvent(input: {
  type: DomainEventType;
  idempotencyKey: string;
  recipientUserId: string;
  resourceId: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  const col = await getCollection<DomainEventDoc>("domainEvents");
  await col.updateOne(
    { idempotencyKey: input.idempotencyKey },
    {
      $setOnInsert: {
        ...input,
        status: "PENDING_DELIVERY",
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
}

export async function listDomainEvents(limit = 50) {
  const col = await getCollection<DomainEventDoc>("domainEvents");
  return col.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
}
