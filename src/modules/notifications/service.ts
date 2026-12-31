import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { UserDoc } from "@/modules/identity/service";
import type { EnrollmentDoc } from "@/modules/assignments/service";
import type { DomainEventDoc } from "@/modules/events/service";
import { localizedStringSchema } from "@/modules/content/service";

export const createTrainingEventSchema = z
  .object({
    title: localizedStringSchema,
    description: localizedStringSchema.optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    meetingUrl: z
      .string()
      .url()
      .refine((u) => u.startsWith("https://"), "Meeting URL must use HTTPS.")
      .optional(),
    departmentIds: z.array(z.string()).default([]),
    partnerGroupIds: z.array(z.string()).default([]),
    batchIds: z.array(z.string()).default([]),
    liveClassLanguage: z.enum(["en", "si", "ta"]).default("en"),
  })
  .strict()
  .refine((v) => new Date(v.endAt).getTime() > new Date(v.startAt).getTime(), {
    message: "endAt must be after startAt.",
    path: ["endAt"],
  });

export interface TrainingEventDoc {
  _id?: ObjectId;
  title: { en: string; si?: string; ta?: string };
  description?: { en: string; si?: string; ta?: string };
  startAt: Date;
  endAt: Date;
  meetingUrl?: string;
  departmentIds: string[];
  partnerGroupIds: string[];
  batchIds: string[];
  liveClassLanguage: "en" | "si" | "ta";
  createdBy: string;
  createdAt: Date;
}

export interface NotificationDoc {
  _id?: ObjectId;
  userId: string;
  type: string;
  title: string;
  body: string;
  actionHref?: string;
  readAt?: Date | null;
  createdAt: Date;
}

export interface NotificationOutboxDoc {
  _id?: ObjectId;
  idempotencyKey: string;
  channel: "in_app" | "email";
  recipientUserId: string;
  recipientEmail?: string;
  subject: string;
  body: string;
  actionHref?: string;
  status: "PENDING" | "SENT" | "FAILED";
  attempts: number;
  lastError?: string;
  nextRetryAt?: Date;
  sentAt?: Date;
  createdAt: Date;
}

export async function createTrainingEvent(
  actor: AuthActor,
  input: z.infer<typeof createTrainingEventSchema>
) {
  assertPermission(actor, "courses:manage");
  const col = await getCollection<TrainingEventDoc>("trainingEvents");
  const doc: TrainingEventDoc = {
    title: input.title,
    description: input.description,
    startAt: new Date(input.startAt),
    endAt: new Date(input.endAt),
    meetingUrl: input.meetingUrl,
    departmentIds: input.departmentIds,
    partnerGroupIds: input.partnerGroupIds,
    batchIds: input.batchIds,
    liveClassLanguage: input.liveClassLanguage,
    createdBy: actor.userId,
    createdAt: new Date(),
  };
  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "calendar.training_event_created",
    resourceType: "trainingEvent",
    resourceId: id,
    metadata: { startAt: input.startAt, liveClassLanguage: input.liveClassLanguage },
  });

  return { id, ...doc };
}

export async function listTrainingEventsForActor(actor: AuthActor) {
  const [eventsCol, usersCol] = await Promise.all([
    getCollection<TrainingEventDoc>("trainingEvents"),
    getCollection<UserDoc>("users"),
  ]);

  if (actor.role === "SUPER_ADMIN" || actor.role === "ADMIN" || actor.role === "MANAGEMENT") {
    return eventsCol.find({}).sort({ startAt: 1 }).limit(100).toArray();
  }

  const user = ObjectId.isValid(actor.userId)
    ? await usersCol.findOne({ _id: new ObjectId(actor.userId) })
    : null;
  const scopeOr: Record<string, unknown>[] = [
    { departmentIds: { $size: 0 }, partnerGroupIds: { $size: 0 }, batchIds: { $size: 0 } },
  ];
  if (user?.placement.departmentId) {
    scopeOr.push({ departmentIds: user.placement.departmentId });
  }
  if (user?.placement.partnerGroupId) {
    scopeOr.push({ partnerGroupIds: user.placement.partnerGroupId });
  }
  if (user?.placement.batchId) {
    scopeOr.push({ batchIds: user.placement.batchId });
  }

  return eventsCol.find({ $or: scopeOr }).sort({ startAt: 1 }).limit(100).toArray();
}

export async function listNotificationsForActor(actor: AuthActor, limit = 50) {
  const col = await getCollection<NotificationDoc>("notifications");
  return col
    .find({ userId: actor.userId })
    .sort({ createdAt: -1 })
    .limit(Math.min(100, limit))
    .toArray();
}

export async function markNotificationRead(actor: AuthActor, notificationId: string) {
  if (!ObjectId.isValid(notificationId)) {
    throw new AuthError("Invalid notification ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<NotificationDoc>("notifications");
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(notificationId), userId: actor.userId },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new AuthError("Notification not found.", 404, "NOT_FOUND");
  return { id: notificationId, readAt: updated.readAt };
}

async function enqueueOutboxIdempotent(
  item: Omit<NotificationOutboxDoc, "_id" | "status" | "attempts" | "createdAt">
) {
  const outboxCol = await getCollection<NotificationOutboxDoc>("notificationOutbox");
  await outboxCol.updateOne(
    { idempotencyKey: item.idempotencyKey },
    {
      $setOnInsert: {
        ...item,
        status: "PENDING",
        attempts: 0,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
}

/**
 * Durable idempotent scheduler job:
 * 1. Converts PENDING_DELIVERY domainEvents into in-app + email outbox entries.
 * 2. Scans upcoming (<=48h) and overdue enrollments; escalates overdue items to scoped Supervisors.
 * 3. Dispatches PENDING outbox records with retry/backoff and failure visibility (no duplicates).
 */
export async function processNotificationsAndReminders(now = new Date()) {
  const [eventsCol, enrollmentsCol, usersCol, outboxCol, notifCol] = await Promise.all([
    getCollection<DomainEventDoc>("domainEvents"),
    getCollection<EnrollmentDoc>("enrollments"),
    getCollection<UserDoc>("users"),
    getCollection<NotificationOutboxDoc>("notificationOutbox"),
    getCollection<NotificationDoc>("notifications"),
  ]);

  // 1. Drain pending domain events
  const pendingEvents = await eventsCol
    .find({ status: "PENDING_DELIVERY" })
    .limit(100)
    .toArray();

  for (const ev of pendingEvents) {
    const recipient = ObjectId.isValid(ev.recipientUserId)
      ? await usersCol.findOne({ _id: new ObjectId(ev.recipientUserId) })
      : null;

    const subject = `SENU Learning Academy: ${ev.type.replace(".", " ")}`;
    const body = `Event ${ev.type} recorded for resource ${ev.resourceId}.`;

    await enqueueOutboxIdempotent({
      idempotencyKey: `inapp:${ev.idempotencyKey}`,
      channel: "in_app",
      recipientUserId: ev.recipientUserId,
      subject,
      body,
      actionHref: "/en/courses",
    });

    if (recipient?.email) {
      await enqueueOutboxIdempotent({
        idempotencyKey: `email:${ev.idempotencyKey}`,
        channel: "email",
        recipientUserId: ev.recipientUserId,
        recipientEmail: recipient.email,
        subject,
        body,
      });
    }

    await eventsCol.updateOne(
      { _id: ev._id },
      { $set: { status: "DELIVERED" } }
    );
  }

  // 2. Scan upcoming & overdue enrollments (idempotent per day)
  const dayKey = now.toISOString().slice(0, 10);
  const in48h = new Date(now.getTime() + 48 * 3600 * 1000);
  const openEnrollments = await enrollmentsCol
    .find({ status: { $ne: "COMPLETED" }, dueAt: { $lte: in48h } })
    .limit(200)
    .toArray();

  let overdueEscalations = 0;
  for (const enr of openEnrollments) {
    const isOverdue = enr.dueAt.getTime() < now.getTime();
    const learner = ObjectId.isValid(enr.userId)
      ? await usersCol.findOne({ _id: new ObjectId(enr.userId) })
      : null;
    if (!learner || learner.status !== "ACTIVE") continue;

    const kind = isOverdue ? "overdue" : "upcoming_deadline";
    const subject = isOverdue
      ? `Overdue Training Course: ${enr.courseCode}`
      : `Upcoming Course Deadline: ${enr.courseCode}`;
    const body = `Course ${enr.courseCode} is due on ${enr.dueAt.toISOString().slice(0, 10)}.`;

    await enqueueOutboxIdempotent({
      idempotencyKey: `inapp:${kind}:${enr._id!.toHexString()}:${dayKey}`,
      channel: "in_app",
      recipientUserId: enr.userId,
      subject,
      body,
      actionHref: "/en/courses",
    });
    await enqueueOutboxIdempotent({
      idempotencyKey: `email:${kind}:${enr._id!.toHexString()}:${dayKey}`,
      channel: "email",
      recipientUserId: enr.userId,
      recipientEmail: learner.email,
      subject,
      body,
    });

    // Escalate overdue learners to scoped Supervisors (no cross-scope privacy leak)
    if (isOverdue) {
      const scopeFilters: Record<string, unknown>[] = [];
      if (learner.placement.departmentId) {
        scopeFilters.push({ "orgScope.departmentIds": learner.placement.departmentId });
      }
      if (learner.placement.partnerGroupId) {
        scopeFilters.push({ "orgScope.partnerGroupIds": learner.placement.partnerGroupId });
      }
      if (scopeFilters.length > 0) {
        const supervisors = await usersCol
          .find({ role: "SUPERVISOR", status: "ACTIVE", $or: scopeFilters })
          .toArray();
        for (const sup of supervisors) {
          overdueEscalations += 1;
          await enqueueOutboxIdempotent({
            idempotencyKey: `inapp:escalate:${enr._id!.toHexString()}:${sup._id!.toHexString()}:${dayKey}`,
            channel: "in_app",
            recipientUserId: sup._id!.toHexString(),
            subject: `Overdue Learner Escalation: ${learner.lmsId}`,
            body: `Learner ${learner.profile.fullName} (${learner.lmsId}) is overdue on ${enr.courseCode}.`,
            actionHref: "/en/supervisor/queue",
          });
        }
      }
    }
  }

  // 3. Deliver PENDING outbox items
  const pendingOutbox = await outboxCol
    .find({
      status: "PENDING",
      $or: [{ nextRetryAt: { $exists: false } }, { nextRetryAt: { $lte: now } }],
    })
    .limit(200)
    .toArray();

  let sentInApp = 0;
  let sentEmail = 0;
  let failed = 0;

  for (const item of pendingOutbox) {
    try {
      if (item.channel === "in_app") {
        await notifCol.insertOne({
          userId: item.recipientUserId,
          type: "lms_alert",
          title: item.subject,
          body: item.body,
          actionHref: item.actionHref,
          readAt: null,
          createdAt: now,
        });
        sentInApp += 1;
      } else if (item.channel === "email" && item.recipientEmail) {
        await sendEmail({
          to: item.recipientEmail,
          subject: item.subject,
          text: item.body,
          template: "notification",
        });
        sentEmail += 1;
      }

      await outboxCol.updateOne(
        { _id: item._id },
        {
          $set: { status: "SENT", sentAt: now },
          $inc: { attempts: 1 },
        }
      );
    } catch (err) {
      failed += 1;
      const nextAttempts = item.attempts + 1;
      const backoffMs = Math.min(60 * 60 * 1000, 60_000 * Math.pow(2, nextAttempts));
      await outboxCol.updateOne(
        { _id: item._id },
        {
          $set: {
            status: nextAttempts >= 5 ? "FAILED" : "PENDING",
            lastError: err instanceof Error ? err.message : "Delivery failed",
            nextRetryAt: new Date(now.getTime() + backoffMs),
          },
          $inc: { attempts: 1 },
        }
      );
    }
  }

  return {
    processedEvents: pendingEvents.length,
    overdueEscalations,
    sentInApp,
    sentEmail,
    failed,
  };
}
