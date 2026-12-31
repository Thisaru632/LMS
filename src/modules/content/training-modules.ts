import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { AuthError } from "@/modules/rbac/guard";
import type { AuthActor } from "@/modules/rbac/types";
import { writeAuditLog } from "@/modules/audit/service";

export interface TrainingModuleDoc {
  _id?: ObjectId;
  moduleNumber: string;
  name: string;
  nameSi?: string;
  description: string;
  descriptionSi?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const trainingModuleInputSchema = z
  .object({
    moduleNumber: z.string().trim().min(1, "Module number is required").max(30),
    name: z.string().trim().min(2, "Module name is required").max(160),
    nameSi: z.string().trim().max(160).optional(),
    description: z.string().trim().min(2, "Module description is required").max(2000),
    descriptionSi: z.string().trim().max(2000).optional(),
  })
  .strict();

function assertSuperAdmin(actor: AuthActor) {
  if (actor.role !== "SUPER_ADMIN") {
    throw new AuthError(
      "Only Super Admin can manage course modules.",
      403,
      "FORBIDDEN"
    );
  }
}

export async function listTrainingModules() {
  const col = await getCollection<TrainingModuleDoc>("trainingModules");
  const docs = await col.find({}).sort({ createdAt: 1 }).toArray();

  // Sort naturally by moduleNumber (e.g. 1, 2, 10 or M-01, M-02)
  docs.sort((a, b) =>
    a.moduleNumber.localeCompare(b.moduleNumber, undefined, {
      numeric: true,
      sensitivity: "base",
    })
  );

  return docs.map((d) => ({
    id: d._id!.toHexString(),
    moduleNumber: d.moduleNumber,
    name: d.name,
    nameSi: d.nameSi,
    description: d.description,
    descriptionSi: d.descriptionSi,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function getTrainingModuleById(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const col = await getCollection<TrainingModuleDoc>("trainingModules");
  const d = await col.findOne({ _id: new ObjectId(id) });
  if (!d) return null;
  return {
    id: d._id!.toHexString(),
    moduleNumber: d.moduleNumber,
    name: d.name,
    nameSi: d.nameSi,
    description: d.description,
    descriptionSi: d.descriptionSi,
    createdAt: d.createdAt.toISOString(),
  };
}

export async function createTrainingModule(
  actor: AuthActor,
  rawInput: unknown
) {
  assertSuperAdmin(actor);
  const input = trainingModuleInputSchema.parse(rawInput);

  const col = await getCollection<TrainingModuleDoc>("trainingModules");
  const now = new Date();
  const doc: TrainingModuleDoc = {
    moduleNumber: input.moduleNumber,
    name: input.name,
    ...(input.nameSi ? { nameSi: input.nameSi } : {}),
    description: input.description,
    ...(input.descriptionSi ? { descriptionSi: input.descriptionSi } : {}),
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "training_module.created",
    resourceType: "training_module",
    resourceId: id,
    metadata: { moduleNumber: doc.moduleNumber, name: doc.name },
  });

  return {
    id,
    moduleNumber: doc.moduleNumber,
    name: doc.name,
    nameSi: doc.nameSi,
    description: doc.description,
    descriptionSi: doc.descriptionSi,
    createdAt: now.toISOString(),
  };
}

export async function updateTrainingModule(
  actor: AuthActor,
  id: string,
  rawInput: unknown
) {
  assertSuperAdmin(actor);
  if (!ObjectId.isValid(id)) {
    throw new AuthError("Invalid module ID.", 400, "INVALID_ID");
  }
  const input = trainingModuleInputSchema.parse(rawInput);

  const col = await getCollection<TrainingModuleDoc>("trainingModules");
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        moduleNumber: input.moduleNumber,
        name: input.name,
        nameSi: input.nameSi || undefined,
        description: input.description,
        descriptionSi: input.descriptionSi || undefined,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new AuthError("Module not found.", 404, "NOT_FOUND");
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "training_module.updated",
    resourceType: "training_module",
    resourceId: id,
    metadata: { moduleNumber: updated.moduleNumber, name: updated.name },
  });

  return {
    id,
    moduleNumber: updated.moduleNumber,
    name: updated.name,
    nameSi: updated.nameSi,
    description: updated.description,
    descriptionSi: updated.descriptionSi,
  };
}

export async function deleteTrainingModule(actor: AuthActor, id: string) {
  assertSuperAdmin(actor);
  if (!ObjectId.isValid(id)) {
    throw new AuthError("Invalid module ID.", 400, "INVALID_ID");
  }

  const col = await getCollection<TrainingModuleDoc>("trainingModules");
  const existing = await col.findOne({ _id: new ObjectId(id) });
  if (!existing) {
    throw new AuthError("Module not found.", 404, "NOT_FOUND");
  }

  await col.deleteOne({ _id: existing._id });
  const coursesCol = await getCollection<ModuleCourseDoc>("moduleCourses");
  await coursesCol.deleteMany({ moduleId: id });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "training_module.deleted",
    resourceType: "training_module",
    resourceId: id,
    metadata: { moduleNumber: existing.moduleNumber, name: existing.name },
  });

  return { deleted: true, id };
}

/* ------------------------------------------------------------------ */
/*  Courses inside a Module                                           */
/* ------------------------------------------------------------------ */

export interface MeetingRecordingItem {
  title?: string;
  url: string;
}

export interface ModuleCourseDoc {
  _id?: ObjectId;
  moduleId: string;
  title: string;
  titleSi?: string;
  description: string;
  descriptionSi?: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  meetingRecordingUrl?: string;
  meetingRecordings?: MeetingRecordingItem[];
  pdfFileId?: string;
  pdfFileName?: string;
  completionDays: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export const moduleCourseInputSchema = z
  .object({
    title: z.string().trim().min(2, "Title is required").max(200),
    titleSi: z.string().trim().max(200).optional(),
    description: z.string().trim().min(2, "Description is required").max(2000),
    descriptionSi: z.string().trim().max(2000).optional(),
    youtubeUrl: z.string().trim().min(5, "YouTube video link is required").max(500),
    meetingRecordingUrl: z
      .string()
      .trim()
      .url("Meeting recording link must be a valid URL (Google Drive or YouTube)")
      .max(1000)
      .optional(),
    meetingRecordings: z
      .array(
        z.object({
          title: z.string().trim().max(160).optional(),
          url: z
            .string()
            .trim()
            .url("Each meeting recording link must be a valid URL")
            .max(1000),
        })
      )
      .max(20)
      .optional(),
    pdfFileId: z.string().trim().optional(),
    pdfFileName: z.string().trim().max(260).optional(),
    completionDays: z.number().int().min(1).max(365),
  })
  .strict();

function normalizeRecordings(d: ModuleCourseDoc): MeetingRecordingItem[] {
  if (Array.isArray(d.meetingRecordings) && d.meetingRecordings.length > 0) {
    return d.meetingRecordings;
  }
  if (d.meetingRecordingUrl) {
    return [{ url: d.meetingRecordingUrl }];
  }
  return [];
}

export async function listModuleCourses(moduleId: string) {
  if (!ObjectId.isValid(moduleId)) return [];
  const col = await getCollection<ModuleCourseDoc>("moduleCourses");
  const docs = await col.find({ moduleId }).sort({ createdAt: 1 }).toArray();
  return docs.map((d) => ({
    id: d._id!.toHexString(),
    moduleId: d.moduleId,
    title: d.title,
    titleSi: d.titleSi,
    description: d.description,
    descriptionSi: d.descriptionSi,
    youtubeUrl: d.youtubeUrl,
    youtubeVideoId: d.youtubeVideoId,
    meetingRecordings: normalizeRecordings(d),
    pdfFileId: d.pdfFileId,
    pdfFileName: d.pdfFileName,
    completionDays: d.completionDays,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function getModuleCourseById(courseId: string) {
  if (!ObjectId.isValid(courseId)) return null;
  const col = await getCollection<ModuleCourseDoc>("moduleCourses");
  const d = await col.findOne({ _id: new ObjectId(courseId) });
  if (!d) return null;
  return {
    id: d._id!.toHexString(),
    moduleId: d.moduleId,
    title: d.title,
    titleSi: d.titleSi,
    description: d.description,
    descriptionSi: d.descriptionSi,
    youtubeUrl: d.youtubeUrl,
    youtubeVideoId: d.youtubeVideoId,
    meetingRecordings: normalizeRecordings(d),
    pdfFileId: d.pdfFileId,
    pdfFileName: d.pdfFileName,
    completionDays: d.completionDays,
    createdAt: d.createdAt.toISOString(),
  };
}

export async function createModuleCourse(
  actor: AuthActor,
  moduleId: string,
  rawInput: unknown
) {
  assertSuperAdmin(actor);
  if (!ObjectId.isValid(moduleId)) {
    throw new AuthError("Invalid module ID.", 400, "INVALID_ID");
  }
  const mod = await getTrainingModuleById(moduleId);
  if (!mod) {
    throw new AuthError("Module not found.", 404, "NOT_FOUND");
  }

  const input = moduleCourseInputSchema.parse(rawInput);
  const ytId = extractYouTubeVideoId(input.youtubeUrl);
  if (!ytId) {
    throw new AuthError(
      "Please enter a valid YouTube video URL or 11-character Video ID.",
      400,
      "INVALID_YOUTUBE_URL"
    );
  }

  const col = await getCollection<ModuleCourseDoc>("moduleCourses");
  const now = new Date();
  const doc: ModuleCourseDoc = {
    moduleId,
    title: input.title,
    ...(input.titleSi ? { titleSi: input.titleSi } : {}),
    description: input.description,
    ...(input.descriptionSi ? { descriptionSi: input.descriptionSi } : {}),
    youtubeUrl: input.youtubeUrl,
    youtubeVideoId: ytId,
    ...(input.meetingRecordings && input.meetingRecordings.length > 0
      ? { meetingRecordings: input.meetingRecordings }
      : input.meetingRecordingUrl
        ? { meetingRecordings: [{ url: input.meetingRecordingUrl }] }
        : {}),
    ...(input.pdfFileId ? { pdfFileId: input.pdfFileId } : {}),
    ...(input.pdfFileName ? { pdfFileName: input.pdfFileName } : {}),
    completionDays: input.completionDays,
    createdBy: actor.userId,
    createdAt: now,
    updatedAt: now,
  };

  const res = await col.insertOne(doc);
  const id = res.insertedId.toHexString();

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "module_course.created",
    resourceType: "module_course",
    resourceId: id,
    metadata: { moduleId, title: doc.title, completionDays: doc.completionDays },
  });

  return {
    id,
    moduleId,
    title: doc.title,
    titleSi: doc.titleSi,
    description: doc.description,
    descriptionSi: doc.descriptionSi,
    youtubeUrl: doc.youtubeUrl,
    youtubeVideoId: doc.youtubeVideoId,
    meetingRecordings: doc.meetingRecordings ?? [],
    pdfFileId: doc.pdfFileId,
    pdfFileName: doc.pdfFileName,
    completionDays: doc.completionDays,
    createdAt: now.toISOString(),
  };
}

export async function updateModuleCourse(
  actor: AuthActor,
  courseId: string,
  rawInput: unknown
) {
  assertSuperAdmin(actor);
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }
  const input = moduleCourseInputSchema.parse(rawInput);
  const ytId = extractYouTubeVideoId(input.youtubeUrl);
  if (!ytId) {
    throw new AuthError(
      "Please enter a valid YouTube video URL or 11-character Video ID.",
      400,
      "INVALID_YOUTUBE_URL"
    );
  }

  const col = await getCollection<ModuleCourseDoc>("moduleCourses");
  const updated = await col.findOneAndUpdate(
    { _id: new ObjectId(courseId) },
    {
      $set: {
        title: input.title,
        titleSi: input.titleSi || undefined,
        description: input.description,
        descriptionSi: input.descriptionSi || undefined,
        youtubeUrl: input.youtubeUrl,
        youtubeVideoId: ytId,
        meetingRecordingUrl: undefined,
        meetingRecordings:
          input.meetingRecordings && input.meetingRecordings.length > 0
            ? input.meetingRecordings
            : input.meetingRecordingUrl
              ? [{ url: input.meetingRecordingUrl }]
              : [],
        pdfFileId: input.pdfFileId || undefined,
        pdfFileName: input.pdfFileName || undefined,
        completionDays: input.completionDays,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new AuthError("Course not found.", 404, "NOT_FOUND");
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "module_course.updated",
    resourceType: "module_course",
    resourceId: courseId,
    metadata: { title: updated.title, completionDays: updated.completionDays },
  });

  return { id: courseId, title: updated.title };
}

export async function deleteModuleCourse(actor: AuthActor, courseId: string) {
  assertSuperAdmin(actor);
  if (!ObjectId.isValid(courseId)) {
    throw new AuthError("Invalid course ID.", 400, "INVALID_ID");
  }

  const col = await getCollection<ModuleCourseDoc>("moduleCourses");
  const existing = await col.findOne({ _id: new ObjectId(courseId) });
  if (!existing) {
    throw new AuthError("Course not found.", 404, "NOT_FOUND");
  }

  await col.deleteOne({ _id: existing._id });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "module_course.deleted",
    resourceType: "module_course",
    resourceId: courseId,
    metadata: { moduleId: existing.moduleId, title: existing.title },
  });

  return { deleted: true, id: courseId };
}
