import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/modules/identity/schemas";
import { loginWithCredentials } from "@/modules/identity/service";
import { handleApiError, setSessionCookie } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const result = await loginWithCredentials(parsed.identifier, parsed.password, {
      ip,
      userAgent: req.headers.get("user-agent") ?? undefined,
    });

    await setSessionCookie(result.rawSessionToken, result.expiresAt);
    return NextResponse.json({ actor: result.actor });
  } catch (err) {
    return handleApiError(err);
  }
}
