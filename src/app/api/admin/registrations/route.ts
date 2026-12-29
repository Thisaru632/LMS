import { NextRequest, NextResponse } from "next/server";
import { listRegistrations } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam === "PENDING" ||
      statusParam === "APPROVED" ||
      statusParam === "REJECTED"
        ? statusParam
        : undefined;
    const page = Number(searchParams.get("page") ?? 1);
    const limit = Number(searchParams.get("limit") ?? 20);
    const data = await listRegistrations(actor, { status, page, limit });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
