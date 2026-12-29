import { NextRequest, NextResponse } from "next/server";
import { rejectRegistrationSchema } from "@/modules/identity/schemas";
import { rejectRegistration } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = rejectRegistrationSchema.parse(body);
    const result = await rejectRegistration(actor, id, parsed.reason);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
