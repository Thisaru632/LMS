import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  saveExamDraftAnswers,
  submitExamAttempt,
} from "@/modules/exams/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const answersSchema = z
  .object({
    answers: z.record(z.string(), z.string()),
  })
  .strict();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { attemptId } = await context.params;
    const { answers } = answersSchema.parse(await req.json());
    const res = await saveExamDraftAnswers(actor, attemptId, answers);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { attemptId } = await context.params;
    const { answers } = answersSchema.parse(await req.json());
    const res = await submitExamAttempt(actor, attemptId, answers);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
