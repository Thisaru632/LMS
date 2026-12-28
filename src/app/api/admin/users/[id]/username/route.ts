import { NextRequest, NextResponse } from "next/server";
import { updateUsernameSchema } from "@/modules/identity/schemas";
import { updateUsername } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = updateUsernameSchema.parse(await req.json());
    const result = await updateUsername(actor, id, parsed.username, parsed.reason);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
