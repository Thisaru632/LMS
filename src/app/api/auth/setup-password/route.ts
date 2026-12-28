import { NextRequest, NextResponse } from "next/server";
import { setupPasswordSchema } from "@/modules/identity/schemas";
import { completePasswordSetup } from "@/modules/identity/service";
import { handleApiError } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = setupPasswordSchema.parse(body);
    const result = await completePasswordSetup(parsed.token, parsed.password);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
