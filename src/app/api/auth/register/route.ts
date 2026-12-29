import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { registrationSchema } from "@/modules/identity/schemas";
import { submitRegistration } from "@/modules/identity/service";
import { handleApiError } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registrationSchema.parse(body);
    const created = await submitRegistration(parsed);
    return NextResponse.json({ registration: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
