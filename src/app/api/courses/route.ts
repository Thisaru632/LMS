import { NextRequest, NextResponse } from "next/server";
import {
  createCourse,
  createCourseSchema,
  listCourses,
} from "@/modules/content/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam === "DRAFT" ||
      statusParam === "PUBLISHED" ||
      statusParam === "ARCHIVED"
        ? statusParam
        : undefined;
    const data = await listCourses(actor, { status });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createCourseSchema.parse(await req.json());
    const created = await createCourse(actor, parsed);
    return NextResponse.json({ course: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
