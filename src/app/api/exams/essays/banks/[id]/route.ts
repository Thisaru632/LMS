import { NextRequest, NextResponse } from "next/server";
import {
  deleteEssayBank,
  updateEssayBank,
  updateEssayBankSchema,
} from "@/modules/exams/essay";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = updateEssayBankSchema.parse(await req.json());
    const res = await updateEssayBank(actor, id, parsed);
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
    const res = await deleteEssayBank(actor, id);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
