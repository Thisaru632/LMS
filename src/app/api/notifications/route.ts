import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  listNotificationsForActor,
  markNotificationRead,
} from "@/modules/notifications/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const readSchema = z.object({ notificationId: z.string().trim().min(1) }).strict();

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listNotificationsForActor(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { notificationId } = readSchema.parse(await req.json());
    const result = await markNotificationRead(actor, notificationId);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
