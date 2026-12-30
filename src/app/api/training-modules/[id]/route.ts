import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import {
  deleteTrainingModule,
  updateTrainingModule,
} from "@/modules/content/training-modules";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateTrainingModule(actor, id, body);
    return NextResponse.json(updated);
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
    const result = await deleteTrainingModule(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
