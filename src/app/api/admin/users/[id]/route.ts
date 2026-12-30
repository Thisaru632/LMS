import { NextRequest, NextResponse } from "next/server";
import { deleteUserAccount } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const result = await deleteUserAccount(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
