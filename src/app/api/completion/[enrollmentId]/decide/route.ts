import { NextRequest, NextResponse } from "next/server";
import {
  decideFinalCourseCompletion,
  finalApprovalSchema,
} from "@/modules/completion/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ enrollmentId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { enrollmentId } = await context.params;
    const parsed = finalApprovalSchema.parse(await req.json());
    const result = await decideFinalCourseCompletion(actor, enrollmentId, parsed);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
