import { NextRequest, NextResponse } from "next/server";
import {
  createEssayBank,
  createEssayBankSchema,
  listActiveEssayBanks,
} from "@/modules/exams/essay";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    await requireApiActor();
    const items = await listActiveEssayBanks();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createEssayBankSchema.parse(await req.json());
    const bank = await createEssayBank(actor, parsed);
    return NextResponse.json({ essayBank: bank }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
