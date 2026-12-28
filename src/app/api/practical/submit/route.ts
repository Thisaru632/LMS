import { NextRequest, NextResponse } from "next/server";
import {
  submitPracticalEvidence,
  submitPracticalSchema,
} from "@/modules/practical/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = submitPracticalSchema.parse(await req.json());
    const result = await submitPracticalEvidence(actor, parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
