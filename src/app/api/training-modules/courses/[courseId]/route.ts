import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import {
  deleteModuleCourse,
  updateModuleCourse,
} from "@/modules/content/training-modules";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { courseId } = await context.params;
    const body = await req.json();
    const updated = await updateModuleCourse(actor, courseId, body);
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { courseId } = await context.params;
    const result = await deleteModuleCourse(actor, courseId);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
