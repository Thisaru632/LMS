import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { emitDomainEvent } from "@/modules/events/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import type { UserDoc } from "@/modules/identity/service";
import type { CourseDoc } from "@/modules/content/service";

export const createAssignmentRuleSchema = z
  .object({
    courseId: z.string().trim().min(1),
    departmentId: z.string().trim().optional(),
    designationId: z.string().trim().optional(),
    employeeLevelId: z.string().trim().optional(),
    partnerGroupId: z.string().trim().optional(),
    batchId: z.string().trim().optional(),
    dueDays: z.number().int().min(1).max(365).default(30),
    active: z.boolean().default(true),
  })
  .strict();

export const manualAssignSchema = z
  .object({
    userId: z.string().trim().min(1),
    courseId: z.string().trim().min(1),
    dueAt: z.string().datetime().optional(),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export interface AssignmentRuleDoc {
  _id?: ObjectId;
  courseId: string;
  departmentId?: string;
  designationId?: string;
  employeeLevelId?: string;
  partnerGroupId?: string;
  batchId?: string;
  dueDays: number;
  active: boolean;
  createdBy: string;
  createdAt: Date;
}

export type EnrollmentStatus =
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "PENDING_SUPERVISOR_APPROVAL"
  | "REMEDIATION_REQUIRED"
  | "COMPLETED";

export interface EnrollmentDoc {
  _id?: ObjectId;
  userId: string;
  courseId: string;
  courseCode: string;
  courseVersionNumber: number;
  source: "AUTO_RULE" | "MANUAL";
  ruleId?: string;
  assignedBy?: string;
  assignmentReason?: string;
  status: EnrollmentStatus;
  dueAt: Date;
  extraExamAttemptsGranted: number;
  gateStatus: {
    videoPassed: boolean;
    mcqPassed: boolean;
    practicalPassed: boolean;
    supervisorApproved: boolean;
  };
  completedAt?: Date;
  completionSnapshot?: {
    learnerFullName: string;
    learnerLmsId: string;
    courseTitle: { en: string; si?: string; ta?: string };
    courseVersionNumber: number;
    bestMcqScorePct?: number;
    practicalGrade?: string;
    approvedBySupervisorId: string;
    delegationId?: string;
    completedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

export async function createAssignmentRule(
  actor: AuthActor,
  input: z.infer<typeof createAssignmentRuleSchema>
) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(input.courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }
  const coursesCol = await getCollection<CourseDoc>("courses");
  const course = await coursesCol.findOne({ _id: new ObjectId(input.courseId) });
  if (!course) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  const rulesCol = await getCollection<AssignmentRuleDoc>("assignmentRules");
  const doc: AssignmentRuleDoc = {
    ...input,
    createdBy: actor.userId,
    createdAt: new Date(),
  };
  const res = await rulesCol.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "assignment_rule.created",
    resourceType: "assignmentRule",
    resourceId: id,
    metadata: { courseId: input.courseId, departmentId: input.departmentId, partnerGroupId: input.partnerGroupId },
  });

  return { id, ...doc };
}

function ruleMatchesUser(rule: AssignmentRuleDoc, user: UserDoc): boolean {
  if (!rule.active) return false;
  if (rule.departmentId && rule.departmentId !== user.placement.departmentId) return false;
  if (rule.designationId && rule.designationId !== user.placement.designationId) return false;
  if (rule.employeeLevelId && rule.employeeLevelId !== user.placement.employeeLevelId) return false;
  if (rule.partnerGroupId && rule.partnerGroupId !== user.placement.partnerGroupId) return false;
  if (rule.batchId && rule.batchId !== user.placement.batchId) return false;
  return true;
}

/**
 * Idempotent auto-assignment evaluator.
 * Preserves all prior completed enrollments and version history across role/department changes.
 */
export async function evaluateAutoAssignmentsForUser(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  const [usersCol, rulesCol, coursesCol, enrollmentsCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<AssignmentRuleDoc>("assignmentRules"),
    getCollection<CourseDoc>("courses"),
    getCollection<EnrollmentDoc>("enrollments"),
  ]);

  const user = await usersCol.findOne({ _id: new ObjectId(userId) });
  if (!user || user.status === "SUSPENDED" || user.status === "ARCHIVED") {
    return { createdCount: 0, enrollments: [] };
  }

  const activeRules = await rulesCol.find({ active: true }).toArray();
  const matchingRules = activeRules.filter((r) => ruleMatchesUser(r, user));

  let createdCount = 0;
  const createdIds: string[] = [];

  for (const rule of matchingRules) {
    const course = await coursesCol.findOne({
      _id: new ObjectId(rule.courseId),
      status: "PUBLISHED",
    });
    if (!course) continue;

    const versionNum = Math.max(1, course.latestVersionNumber);
    const existing = await enrollmentsCol.findOne({
      userId,
      courseId: rule.courseId,
      courseVersionNumber: versionNum,
    });
    if (existing) continue; // Idempotent: do not duplicate or reset progress

    const now = new Date();
    const days = rule.dueDays ?? course.completionDays ?? 14;
    const dueAt = new Date(now.getTime() + days * 24 * 3600 * 1000);
    const enrollment: EnrollmentDoc = {
      userId,
      courseId: rule.courseId,
      courseCode: course.code,
      courseVersionNumber: versionNum,
      source: "AUTO_RULE",
      ruleId: rule._id!.toHexString(),
      status: "ASSIGNED",
      dueAt,
      extraExamAttemptsGranted: 0,
      gateStatus: {
        videoPassed: false,
        mcqPassed: !course.gatesConfig.mcqRequired,
        practicalPassed: !course.gatesConfig.practicalRequired,
        supervisorApproved: !course.gatesConfig.supervisorApprovalRequired,
      },
      createdAt: now,
      updatedAt: now,
    };

    const res = await enrollmentsCol.insertOne(enrollment);
    const enrollId = res.insertedId.toHexString();
    createdCount += 1;
    createdIds.push(enrollId);

    await emitDomainEvent({
      type: "assignment.created",
      idempotencyKey: `assign:${userId}:${rule.courseId}:v${versionNum}`,
      recipientUserId: userId,
      resourceId: enrollId,
      payload: { courseCode: course.code, dueAt: dueAt.toISOString(), source: "AUTO_RULE" },
    });
  }

  return { createdCount, createdIds };
}

export async function manualAssignCourse(
  actor: AuthActor,
  input: z.infer<typeof manualAssignSchema>
) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(input.userId) || !ObjectId.isValid(input.courseId)) {
    throw new AuthError("Invalid user or course ID.", 400, "INVALID_ID");
  }

  const [coursesCol, enrollmentsCol] = await Promise.all([
    getCollection<CourseDoc>("courses"),
    getCollection<EnrollmentDoc>("enrollments"),
  ]);

  const course = await coursesCol.findOne({
    _id: new ObjectId(input.courseId),
    status: "PUBLISHED",
  });
  if (!course) {
    throw new AuthError("Published course not found.", 404, "NOT_FOUND");
  }

  const versionNum = Math.max(1, course.latestVersionNumber);
  const existing = await enrollmentsCol.findOne({
    userId: input.userId,
    courseId: input.courseId,
    courseVersionNumber: versionNum,
  });
  if (existing) {
    return { id: existing._id!.toHexString(), alreadyAssigned: true };
  }

  const now = new Date();
  const defaultDays = course.completionDays ?? 14;
  const dueAt = input.dueAt
    ? new Date(input.dueAt)
    : new Date(now.getTime() + defaultDays * 24 * 3600 * 1000);

  const doc: EnrollmentDoc = {
    userId: input.userId,
    courseId: input.courseId,
    courseCode: course.code,
    courseVersionNumber: versionNum,
    source: "MANUAL",
    assignedBy: actor.userId,
    assignmentReason: input.reason,
    status: "ASSIGNED",
    dueAt,
    extraExamAttemptsGranted: 0,
    gateStatus: {
      videoPassed: false,
      mcqPassed: !course.gatesConfig.mcqRequired,
      practicalPassed: !course.gatesConfig.practicalRequired,
      supervisorApproved: !course.gatesConfig.supervisorApprovalRequired,
    },
    createdAt: now,
    updatedAt: now,
  };

  const res = await enrollmentsCol.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "enrollment.manual_assigned",
    resourceType: "enrollment",
    resourceId: id,
    reason: input.reason,
    metadata: { userId: input.userId, courseCode: course.code },
  });

  await emitDomainEvent({
    type: "assignment.created",
    idempotencyKey: `assign:${input.userId}:${input.courseId}:v${versionNum}`,
    recipientUserId: input.userId,
    resourceId: id,
    payload: { courseCode: course.code, dueAt: dueAt.toISOString(), source: "MANUAL" },
  });

  return { id, alreadyAssigned: false };
}

/**
 * Enforces prerequisite gating on direct lesson/exam routes.
 */
export async function assertPrerequisitesSatisfied(
  userId: string,
  course: CourseDoc
): Promise<void> {
  if (!course.prerequisites || course.prerequisites.length === 0) return;

  const enrollmentsCol = await getCollection<EnrollmentDoc>("enrollments");
  const completed = await enrollmentsCol
    .find({
      userId,
      courseCode: { $in: course.prerequisites },
      status: "COMPLETED",
    })
    .toArray();

  const completedCodes = new Set(completed.map((e) => e.courseCode));
  const missing = course.prerequisites.filter((code) => !completedCodes.has(code));
  if (missing.length > 0) {
    throw new AuthError(
      `Course locked: complete prerequisite course(s) first: ${missing.join(", ")}.`,
      403,
      "PREREQUISITE_LOCKED"
    );
  }
}

export async function listLearnerEnrollments(actor: AuthActor) {
  const enrollmentsCol = await getCollection<EnrollmentDoc>("enrollments");
  const docs = await enrollmentsCol
    .find({ userId: actor.userId })
    .sort({ dueAt: 1 })
    .limit(100)
    .toArray();

  return docs.map((e) => ({
    id: e._id!.toHexString(),
    courseId: e.courseId,
    courseCode: e.courseCode,
    courseVersionNumber: e.courseVersionNumber,
    status: e.status,
    dueAt: e.dueAt,
    gateStatus: e.gateStatus,
    completedAt: e.completedAt,
    completionSnapshot: e.completionSnapshot,
  }));
}
