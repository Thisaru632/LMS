import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { requestPasswordResetSchema } from "@/modules/identity/schemas";
import { requestPasswordReset } from "@/modules/identity/service";
import { handleApiError } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 }
      );
    }
    const body = await req.json();
    const parsed = requestPasswordResetSchema.parse(body);
    await requestPasswordReset(parsed.identifier);
    return NextResponse.json({
      ok: true,
      message: "If an active account matches, a password reset link has been sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
