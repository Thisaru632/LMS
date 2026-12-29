import { NextRequest, NextResponse } from "next/server";
import {
  createAssignmentRule,
  createAssignmentRuleSchema,
} from "@/modules/assignments/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createAssignmentRuleSchema.parse(await req.json());
    const rule = await createAssignmentRule(actor, parsed);
    return NextResponse.json({ rule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
