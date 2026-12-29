import { NextRequest, NextResponse } from "next/server";
import { approveRegistrationSchema } from "@/modules/identity/schemas";
import { approveRegistration } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = approveRegistrationSchema.parse(body);
    const result = await approveRegistration(actor, id, parsed);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
