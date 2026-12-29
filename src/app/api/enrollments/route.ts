import { NextResponse } from "next/server";
import { listLearnerEnrollments } from "@/modules/assignments/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listLearnerEnrollments(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
