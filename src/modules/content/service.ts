import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { writeAuditLog } from "@/modules/audit/service";
import { AuthError, assertPermission } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";

export const localizedStringSchema = z.object({
  en: z.string().trim().min(1).max(400),
  si: z.string().trim().max(400).optional(),
  ta: z.string().trim().max(400).optional(),
});

export const lessonShellSchema = z.object({
  id: z.string().trim().min(1),
  order: z.number().int().min(0),
  type: z.enum(["youtube", "pdf", "doc", "image", "audio", "text"]),
  title: localizedStringSchema,
  requiredForCompletion: z.boolean().default(true),
  youtubeVideoId: z.string().trim().max(32).optional(),
  durationSec: z.number().int().min(0).optional(),
});

export const moduleShellSchema = z.object({
  id: z.string().trim().min(1),
  order: z.number().int().min(0),
  title: localizedStringSchema,
  lessons: z.array(lessonShellSchema).default([]),
});

export const createCourseSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Course code must be uppercase alphanumeric/_/-."),
    title: localizedStringSchema,
    description: localizedStringSchema,
    targetAudience: z.enum(["CALL_CENTER", "PARTNER_PROGRAMME", "ALL"]).default("ALL"),
    targetLevelCode: z.string().trim().min(1).max(40).optional(),
    completionDays: z.number().int().min(1).max(365).optional(),
    prerequisites: z.array(z.string()).default([]),
    approvedLocales: z.array(z.enum(["en", "si", "ta"])).default(["en"]),
    isTestPlaceholder: z.boolean().default(false),
    gatesConfig: z
      .object({
        minVideoCoveragePct: z.number().int().min(90).max(100).default(90),
        mcqRequired: z.boolean().default(true),
        mcqPassMarkPct: z.number().int().min(1).max(100).default(70),
        mcqTimeLimitMinutes: z.number().int().min(5).max(180).default(30),
        mcqMaxAttempts: z.number().int().min(1).max(10).default(3),
        practicalRequired: z.boolean().default(true),
        supervisorApprovalRequired: z.boolean().default(true),
      })
      .default({
        minVideoCoveragePct: 90,
        mcqRequired: true,
        mcqPassMarkPct: 70,
        mcqTimeLimitMinutes: 30,
        mcqMaxAttempts: 3,
        practicalRequired: true,
        supervisorApprovalRequired: true,
      }),
    modules: z.array(moduleShellSchema).default([]),
  })
  .strict();

export const updateCourseSchema = createCourseSchema.partial().strict();

export interface CourseDoc {
  _id?: ObjectId;
  code: string;
  title: { en: string; si?: string; ta?: string };
  description: { en: string; si?: string; ta?: string };
  targetAudience: "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL";
  targetLevelCode?: string;
  completionDays?: number;
  prerequisites: string[];
  approvedLocales?: ("en" | "si" | "ta")[];
  isTestPlaceholder: boolean;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  latestVersionNumber: number;
  currentPublishedVersionId?: string;
  gatesConfig: {
    minVideoCoveragePct: number;
    mcqRequired: boolean;
    mcqPassMarkPct: number;
    mcqTimeLimitMinutes: number;
    mcqMaxAttempts: number;
    practicalRequired: boolean;
    supervisorApprovalRequired: boolean;
  };
  modules: z.infer<typeof moduleShellSchema>[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseVersionDoc {
  _id?: ObjectId;
  courseId: string;
  versionNumber: number;
  snapshot: Omit<CourseDoc, "_id">;
  publishedBy: string;
  publishedAt: Date;
}

export async function listCourses(
  actor: AuthActor,
  options: { status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"; page?: number; limit?: number } = {}
) {
  assertPermission(actor, "courses:read");
  const col = await getCollection<CourseDoc>("courses");
  const filter: Record<string, unknown> = {};

  // Learners only see published courses
  if (actor.role === "EMPLOYEE" || actor.role === "PARTNER_COORDINATOR") {
    filter.status = "PUBLISHED";
  } else if (options.status) {
    filter.status = options.status;
  }

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));

  const [docs, total] = await Promise.all([
    col
      .find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    col.countDocuments(filter),
  ]);

  return {
    items: docs.map((c) => ({
      id: c._id!.toHexString(),
      code: c.code,
      title: c.title,
      description: c.description,
      targetAudience: c.targetAudience,
      targetLevelCode: c.targetLevelCode ?? "ALL",
      completionDays: c.completionDays ?? 14,
      status: c.status,
      latestVersionNumber: c.latestVersionNumber,
      isTestPlaceholder: c.isTestPlaceholder,
      gatesConfig: c.gatesConfig,
      moduleCount: c.modules.length,
      modules: c.modules,
      updatedAt: c.updatedAt,
    })),
    total,
    page,
    limit,
  };
}

/**
 * DFS prerequisite cycle detection across course codes.
 * Rejects self-references (A -> A) and indirect cycles (A -> B -> A).
 */
export async function assertNoPrerequisiteCycle(
  courseCode: string,
  newPrerequisites: string[]
): Promise<void> {
  if (newPrerequisites.includes(courseCode)) {
    throw new AuthError(
      `Prerequisite cycle detected: course '${courseCode}' cannot depend on itself.`,
      400,
      "PREREQUISITE_CYCLE"
    );
  }
  if (newPrerequisites.length === 0) return;

  const col = await getCollection<CourseDoc>("courses");
  const allCourses = await col
    .find({}, { projection: { code: 1, prerequisites: 1 } })
    .toArray();
  const graph = new Map<string, string[]>();
  for (const c of allCourses) {
    graph.set(c.code, c.prerequisites ?? []);
  }
  graph.set(courseCode, newPrerequisites);

  const visited = new Set<string>();
  const stack = [...newPrerequisites];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === courseCode) {
      throw new AuthError(
        `Prerequisite cycle detected involving course '${courseCode}'.`,
        400,
        "PREREQUISITE_CYCLE"
      );
    }
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of graph.get(curr) ?? []) {
      stack.push(next);
    }
  }
}

export async function createCourse(
  actor: AuthActor,
  input: z.infer<typeof createCourseSchema>
) {
  assertPermission(actor, "courses:manage");
  const col = await getCollection<CourseDoc>("courses");
  const dup = await col.findOne({ code: input.code });
  if (dup) {
    throw new AuthError(`Course code '${input.code}' already exists.`, 409, "DUPLICATE_CODE");
  }
  await assertNoPrerequisiteCycle(input.code, input.prerequisites);

  const now = new Date();
  const doc: CourseDoc = {
    ...input,
    targetLevelCode: input.targetLevelCode ?? "ALL",
    completionDays: input.completionDays ?? 14,
    status: "DRAFT",
    latestVersionNumber: 0,
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "course.created",
    resourceType: "course",
    resourceId: id,
    metadata: { code: input.code },
  });

  return { id, ...doc };
}

export async function updateCourse(
  actor: AuthActor,
  courseId: string,
  input: z.infer<typeof updateCourseSchema>
) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }
  const col = await getCollection<CourseDoc>("courses");
  const existing = await col.findOne({ _id: new ObjectId(courseId) });
  if (!existing) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  if (input.prerequisites) {
    await assertNoPrerequisiteCycle(input.code ?? existing.code, input.prerequisites);
  }

  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(courseId) },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "course.updated",
    resourceType: "course",
    resourceId: courseId,
  });

  return { id: courseId, ...updated };
}

export async function publishCourse(actor: AuthActor, courseId: string) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }
  const [coursesCol, versionsCol] = await Promise.all([
    getCollection<CourseDoc>("courses"),
    getCollection<CourseVersionDoc>("courseVersions"),
  ]);

  const course = await coursesCol.findOne({ _id: new ObjectId(courseId) });
  if (!course) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  // Tri-language publish guard: every declared approved locale must have title & description
  const approvedLocales = course.approvedLocales ?? ["en"];
  for (const loc of approvedLocales) {
    if (!course.title[loc]?.trim() || !course.description[loc]?.trim()) {
      throw new AuthError(
        `Cannot publish: approved locale '${loc}' is missing required title or description.`,
        400,
        "INCOMPLETE_LOCALIZATION"
      );
    }
  }

  const nextVersion = course.latestVersionNumber + 1;
  const now = new Date();
  const { _id, ...snapshotBody } = course;
  void _id;

  const verRes = await versionsCol.insertOne({
    courseId,
    versionNumber: nextVersion,
    snapshot: {
      ...snapshotBody,
      status: "PUBLISHED",
      latestVersionNumber: nextVersion,
      updatedAt: now,
    },
    publishedBy: actor.userId,
    publishedAt: now,
  });

  const versionId = verRes.insertedId.toHexString();
  await coursesCol.updateOne(
    { _id: course._id },
    {
      $set: {
        status: "PUBLISHED",
        latestVersionNumber: nextVersion,
        currentPublishedVersionId: versionId,
        updatedAt: now,
      },
    }
  );

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "course.published",
    resourceType: "course",
    resourceId: courseId,
    metadata: { versionNumber: nextVersion, versionId },
  });

  return { courseId, versionNumber: nextVersion, versionId, status: "PUBLISHED" as const };
}

export async function archiveCourse(actor: AuthActor, courseId: string) {
  assertPermission(actor, "courses:manage");
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }
  const coursesCol = await getCollection<CourseDoc>("courses");
  const updated = await coursesCol.findOneAndUpdate(
    { _id: new ObjectId(courseId) },
    { $set: { status: "ARCHIVED", updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "course.archived",
    resourceType: "course",
    resourceId: courseId,
  });

  return { courseId, status: "ARCHIVED" as const };
}

export async function deleteCourse(actor: AuthActor, courseId: string) {
  if (actor.role !== "SUPER_ADMIN") {
    throw new AuthError(
      "Forbidden: only Super Admin can permanently delete courses.",
      403,
      "FORBIDDEN"
    );
  }
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }

  const [coursesCol, versionsCol, enrollmentsCol, certsCol] = await Promise.all([
    getCollection<CourseDoc>("courses"),
    getCollection<CourseVersionDoc>("courseVersions"),
    getCollection("enrollments"),
    getCollection("certificates"),
  ]);

  const existing = await coursesCol.findOne({ _id: new ObjectId(courseId) });
  if (!existing) throw new AuthError("Course not found.", 404, "NOT_FOUND");

  const [enrollmentCount, certCount] = await Promise.all([
    enrollmentsCol.countDocuments({ courseId }),
    certsCol.countDocuments({ courseId }),
  ]);

  if (enrollmentCount > 0 || certCount > 0) {
    throw new AuthError(
      "Cannot permanently delete a course that has existing learner enrollments or certificates. Use Archive instead to preserve training history.",
      409,
      "COURSE_HAS_HISTORY"
    );
  }

  await Promise.all([
    coursesCol.deleteOne({ _id: existing._id }),
    versionsCol.deleteMany({ courseId }),
  ]);

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "course.deleted",
    resourceType: "course",
    resourceId: courseId,
    metadata: { code: existing.code, titleEn: existing.title.en },
  });

  return { courseId, deleted: true as const };
}
