import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  archiveCourse,
  deleteCourse,
  publishCourse,
  updateCourse,
  updateCourseSchema,
} from "@/modules/content/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const lifecycleSchema = z.object({
  action: z.enum(["publish", "archive"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = updateCourseSchema.parse(await req.json());
    const updated = await updateCourse(actor, id, parsed);
    return NextResponse.json({ course: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const { action } = lifecycleSchema.parse(await req.json());
    const result =
      action === "publish"
        ? await publishCourse(actor, id)
        : await archiveCourse(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const result = await deleteCourse(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
