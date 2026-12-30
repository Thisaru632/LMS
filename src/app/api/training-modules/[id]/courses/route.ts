import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import {
  createModuleCourse,
  listModuleCourses,
} from "@/modules/content/training-modules";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiActor();
    const { id } = await context.params;
    const items = await listModuleCourses(id);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const body = await req.json();
    const created = await createModuleCourse(actor, id, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
