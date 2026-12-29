import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { emitDomainEvent } from "@/modules/events/service";
import { AuthError } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { CourseDoc } from "@/modules/content/service";
import {
  assertPrerequisitesSatisfied,
  type EnrollmentDoc,
} from "@/modules/assignments/service";

export type Interval = [number, number];

export const videoHeartbeatSchema = z
  .object({
    enrollmentId: z.string().trim().min(1),
    lessonId: z.string().trim().min(1),
    courseVersionNumber: z.number().int().min(1),
    segmentStartSec: z.number().min(0),
    segmentEndSec: z.number().min(0),
    currentPositionSec: z.number().min(0),
    durationSec: z.number().positive(),
    eventType: z.enum(["heartbeat", "pause", "ended", "visibility_hidden", "replay"]),
    clientSeq: z.number().int().min(0).optional(),
  })
  .strict();

export interface VideoProgressDoc {
  _id?: ObjectId;
  enrollmentId: string;
  userId: string;
  lessonId: string;
  courseVersionNumber: number;
  durationSec: number;
  mergedIntervals: Interval[];
  distinctWatchedSec: number;
  coveragePct: number;
  resumePositionSec: number;
  activePlaybackSec: number;
  replayCount: number;
  lastHeartbeatAt: Date;
  updatedAt: Date;
}

/**
 * Coalesces overlapping or contiguous [start, end] watched intervals.
 * Prevents overlap replay double-counting and bounds array size.
 */
export function mergeWatchedIntervals(
  intervals: Interval[],
  durationSec: number
): Interval[] {
  const cleaned = intervals
    .map(([s, e]): Interval => [
      Math.max(0, Math.min(s, durationSec)),
      Math.max(0, Math.min(e, durationSec)),
    ])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);

  if (cleaned.length === 0) return [];
  const merged: Interval[] = [cleaned[0]];

  for (let i = 1; i < cleaned.length; i++) {
    const [currStart, currEnd] = cleaned[i];
    const last = merged[merged.length - 1];
    // Merge overlapping or within 1.5s jitter tolerance
    if (currStart <= last[1] + 1.5) {
      last[1] = Math.max(last[1], currEnd);
    } else {
      merged.push([currStart, currEnd]);
    }
  }
  return merged;
}

export function computeDistinctWatchedSeconds(intervals: Interval[]): number {
  return intervals.reduce((sum, [s, e]) => sum + Math.max(0, e - s), 0);
}

/** Maximum plausible continuous playback delta per heartbeat (seconds). */
const MAX_PLAUSIBLE_SEGMENT_SEC = 45;

export async function recordVideoProgress(
  actor: AuthActor,
  input: z.infer<typeof videoHeartbeatSchema>
) {
  if (!ObjectId.isValid(input.enrollmentId)) {
    throw new AuthError("Invalid enrollment ID.", 400, "INVALID_ID");
  }

  const [enrollmentsCol, coursesCol, progressCol] = await Promise.all([
    getCollection<EnrollmentDoc>("enrollments"),
    getCollection<CourseDoc>("courses"),
    getCollection<VideoProgressDoc>("videoProgress"),
  ]);

  const enrollment = await enrollmentsCol.findOne({
    _id: new ObjectId(input.enrollmentId),
  });
  if (!enrollment) {
    throw new AuthError("Enrollment not found.", 404, "NOT_FOUND");
  }
  if (enrollment.userId !== actor.userId) {
    throw new AuthError("Forbidden: cannot record progress for another learner.", 403, "FORBIDDEN");
  }
  if (enrollment.courseVersionNumber !== input.courseVersionNumber) {
    throw new AuthError(
      "Lesson version mismatch with learner enrollment version.",
      409,
      "VERSION_MISMATCH"
    );
  }

  const course = await coursesCol.findOne({ _id: new ObjectId(enrollment.courseId) });
  if (!course) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  await assertPrerequisitesSatisfied(actor.userId, course);

  // Verify lesson belongs to this course and is a youtube lesson
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const lesson = allLessons.find((l) => l.id === input.lessonId);
  if (!lesson || lesson.type !== "youtube") {
    throw new AuthError("Video lesson not found in this course.", 404, "LESSON_NOT_FOUND");
  }

  const authoritativeDuration = lesson.durationSec ?? input.durationSec;
  const rawDelta = input.segmentEndSec - input.segmentStartSec;

  // Reject implausible seek-skip jumps (e.g., jumping from 5s to 595s in one heartbeat)
  let creditedSegment: Interval | null = null;
  let skippedReason: string | undefined;
  if (rawDelta > 0 && rawDelta <= MAX_PLAUSIBLE_SEGMENT_SEC) {
    creditedSegment = [input.segmentStartSec, input.segmentEndSec];
  } else if (rawDelta > MAX_PLAUSIBLE_SEGMENT_SEC) {
    skippedReason = "IMPLAUSIBLE_SEEK_JUMP_IGNORED";
  }

  const existing = await progressCol.findOne({
    enrollmentId: input.enrollmentId,
    lessonId: input.lessonId,
  });

  const prevIntervals = existing?.mergedIntervals ?? [];
  const nextIntervals = creditedSegment
    ? mergeWatchedIntervals([...prevIntervals, creditedSegment], authoritativeDuration)
    : prevIntervals;

  const distinctWatchedSec = computeDistinctWatchedSeconds(nextIntervals);
  const coveragePct = Math.min(
    100,
    Number(((distinctWatchedSec / authoritativeDuration) * 100).toFixed(2))
  );
  const activePlaybackSec =
    (existing?.activePlaybackSec ?? 0) + (creditedSegment ? rawDelta : 0);
  const replayCount =
    (existing?.replayCount ?? 0) + (input.eventType === "replay" ? 1 : 0);

  const now = new Date();
  await progressCol.updateOne(
    { enrollmentId: input.enrollmentId, lessonId: input.lessonId },
    {
      $set: {
        userId: actor.userId,
        courseVersionNumber: enrollment.courseVersionNumber,
        durationSec: authoritativeDuration,
        mergedIntervals: nextIntervals,
        distinctWatchedSec,
        coveragePct,
        resumePositionSec: Math.min(input.currentPositionSec, authoritativeDuration),
        activePlaybackSec,
        replayCount,
        lastHeartbeatAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  // Re-evaluate Gate 1 across ALL required video lessons in the course
  const requiredVideos = allLessons.filter(
    (l) => l.type === "youtube" && l.requiredForCompletion
  );
  const minPct = Math.max(90, course.gatesConfig.minVideoCoveragePct);

  let videoGatePassed = true;
  if (requiredVideos.length > 0) {
    const progressDocs = await progressCol
      .find({
        enrollmentId: input.enrollmentId,
        lessonId: { $in: requiredVideos.map((v) => v.id) },
      })
      .toArray();
    const byLesson = new Map(progressDocs.map((p) => [p.lessonId, p.coveragePct]));
    videoGatePassed = requiredVideos.every((v) => (byLesson.get(v.id) ?? 0) >= minPct);
  }

  const nextStatus =
    enrollment.status === "ASSIGNED" ? "IN_PROGRESS" : enrollment.status;
  await enrollmentsCol.updateOne(
    { _id: enrollment._id },
    {
      $set: {
        status: nextStatus,
        "gateStatus.videoPassed": videoGatePassed,
        updatedAt: now,
      },
    }
  );

  if (videoGatePassed && !enrollment.gateStatus.videoPassed) {
    await emitDomainEvent({
      type: "video.gate_completed",
      idempotencyKey: `video_gate:${input.enrollmentId}`,
      recipientUserId: actor.userId,
      resourceId: input.enrollmentId,
      payload: { courseCode: course.code, minRequiredPct: minPct },
    });
  }

  return {
    lessonId: input.lessonId,
    distinctWatchedSec,
    coveragePct,
    resumePositionSec: Math.min(input.currentPositionSec, authoritativeDuration),
    activePlaybackSec,
    replayCount,
    videoGatePassed,
    skippedReason,
  };
}
