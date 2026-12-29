import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  grantExtraAttemptSchema,
  grantExtraExamAttempts,
} from "@/modules/exams/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const bodySchema = grantExtraAttemptSchema.extend({
  enrollmentId: z.string().trim().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = bodySchema.parse(await req.json());
    const { enrollmentId, ...rest } = parsed;
    const res = await grantExtraExamAttempts(actor, enrollmentId, rest);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
