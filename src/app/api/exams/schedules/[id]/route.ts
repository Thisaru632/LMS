import { NextRequest, NextResponse } from "next/server";
import { deleteExamSchedule } from "@/modules/exams/schedule";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const res = await deleteExamSchedule(actor, id);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
