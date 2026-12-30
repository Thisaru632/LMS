import { NextRequest, NextResponse } from "next/server";
import {
  gradeEssaySchema,
  gradeEssaySubmission,
} from "@/modules/exams/essay";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = gradeEssaySchema.parse(await req.json());
    const res = await gradeEssaySubmission(actor, id, parsed);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
