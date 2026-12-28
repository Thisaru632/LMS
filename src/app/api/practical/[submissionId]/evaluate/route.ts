import { NextRequest, NextResponse } from "next/server";
import {
  evaluatePracticalSchema,
  evaluatePracticalSubmission,
} from "@/modules/practical/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { submissionId } = await context.params;
    const parsed = evaluatePracticalSchema.parse(await req.json());
    const result = await evaluatePracticalSubmission(actor, submissionId, parsed);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
