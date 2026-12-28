import { NextRequest, NextResponse } from "next/server";
import { resetPasswordSchema } from "@/modules/identity/schemas";
import { completePasswordReset } from "@/modules/identity/service";
import { handleApiError } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.parse(body);
    const result = await completePasswordReset(parsed.token, parsed.password);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
