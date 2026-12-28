import { NextRequest, NextResponse } from "next/server";
import {
  manualAssignCourse,
  manualAssignSchema,
} from "@/modules/assignments/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = manualAssignSchema.parse(await req.json());
    const result = await manualAssignCourse(actor, parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
