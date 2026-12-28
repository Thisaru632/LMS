import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  recordVideoProgress,
  videoHeartbeatSchema,
} from "@/modules/learning/video";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const rl = checkRateLimit(`video-hb:${actor.userId}`, 120, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many video heartbeats." }, { status: 429 });
    }
    const parsed = videoHeartbeatSchema.parse(await req.json());
    const result = await recordVideoProgress(actor, parsed);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
