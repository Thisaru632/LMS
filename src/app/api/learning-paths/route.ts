import { NextRequest, NextResponse } from "next/server";
import {
  createLearningPath,
  createLearningPathSchema,
  listLearningPaths,
} from "@/modules/content/learning-paths";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listLearningPaths(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = createLearningPathSchema.parse(await req.json());
    const path = await createLearningPath(actor, parsed);
    return NextResponse.json({ learningPath: path }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
