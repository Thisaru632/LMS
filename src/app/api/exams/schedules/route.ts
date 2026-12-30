import { NextRequest, NextResponse } from "next/server";
import {
  createExamSchedule,
  createExamScheduleSchema,
  listExamSchedules,
} from "@/modules/exams/schedule";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    await requireApiActor();
    const items = await listExamSchedules();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createExamScheduleSchema.parse(await req.json());
    const schedule = await createExamSchedule(actor, parsed);
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
