import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import {
  createTrainingModule,
  listTrainingModules,
} from "@/modules/content/training-modules";

export async function GET() {
  try {
    await requireApiActor();
    const items = await listTrainingModules();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const body = await req.json();
    const created = await createTrainingModule(actor, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
