import { NextRequest, NextResponse } from "next/server";
import {
  listEssaySubmissionsForActor,
  submitEssayAnswers,
  submitEssaySchema,
} from "@/modules/exams/essay";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listEssaySubmissionsForActor(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = submitEssaySchema.parse(await req.json());
    const res = await submitEssayAnswers(actor, parsed);
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
