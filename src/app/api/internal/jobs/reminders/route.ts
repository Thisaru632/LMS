import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { processNotificationsAndReminders } from "@/modules/notifications/service";
import { getCurrentActor, handleApiError } from "@/modules/identity/http";

/**
 * Protected scheduler endpoint (no open unauthenticated cron).
 * Accepts either valid `x-cron-secret` matching INTERNAL_CRON_SECRET
 * OR an authenticated SUPER_ADMIN session.
 */
export async function POST(req: NextRequest) {
  try {
    const env = getEnv();
    const headerSecret = req.headers.get("x-cron-secret") ?? "";

    let authorized = false;
    if (env.INTERNAL_CRON_SECRET && headerSecret.length === env.INTERNAL_CRON_SECRET.length) {
      authorized = crypto.timingSafeEqual(
        Buffer.from(headerSecret),
        Buffer.from(env.INTERNAL_CRON_SECRET)
      );
    }

    if (!authorized) {
      const actor = await getCurrentActor();
      if (actor?.role === "SUPER_ADMIN") {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "Unauthorized scheduler invocation." },
        { status: 401 }
      );
    }

    const summary = await processNotificationsAndReminders();
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return handleApiError(err);
  }
}
