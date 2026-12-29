import { NextResponse } from "next/server";
import { getCurrentActor, handleApiError } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ actor: null }, { status: 401 });
    }
    return NextResponse.json({ actor });
  } catch (err) {
    return handleApiError(err);
  }
}
