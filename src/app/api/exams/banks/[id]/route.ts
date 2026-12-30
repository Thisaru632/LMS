import { NextRequest, NextResponse } from "next/server";
import {
  deleteQuestionBank,
  updateQuestionBank,
  updateQuestionBankSchema,
} from "@/modules/exams/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = updateQuestionBankSchema.parse(await req.json());
    const res = await updateQuestionBank(actor, id, parsed);
    return NextResponse.json(res);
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
    const res = await deleteQuestionBank(actor, id);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
