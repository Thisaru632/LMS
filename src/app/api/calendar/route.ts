import { NextRequest, NextResponse } from "next/server";
import {
  createTrainingEvent,
  createTrainingEventSchema,
  listTrainingEventsForActor,
} from "@/modules/notifications/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listTrainingEventsForActor(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createTrainingEventSchema.parse(await req.json());
    const event = await createTrainingEvent(actor, parsed);
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
