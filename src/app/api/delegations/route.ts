import { NextRequest, NextResponse } from "next/server";
import {
  createDelegationSchema,
  createSupervisorDelegation,
  listSupervisorDelegations,
} from "@/modules/organization/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listSupervisorDelegations(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createDelegationSchema.parse(await req.json());
    const created = await createSupervisorDelegation(actor, parsed);
    return NextResponse.json({ delegation: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
