import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { startExamAttempt } from "@/modules/exams/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const startSchema = z.object({ enrollmentId: z.string().trim().min(1) }).strict();

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { enrollmentId } = startSchema.parse(await req.json());
    const attempt = await startExamAttempt(actor, enrollmentId);
    return NextResponse.json(attempt, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
