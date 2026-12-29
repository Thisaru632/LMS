import { NextRequest, NextResponse } from "next/server";
import {
  createQuestionBank,
  createQuestionBankSchema,
} from "@/modules/exams/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createQuestionBankSchema.parse(await req.json());
    const bank = await createQuestionBank(actor, parsed);
    return NextResponse.json({ questionBank: bank }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
