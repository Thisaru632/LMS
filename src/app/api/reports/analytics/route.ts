import { NextRequest, NextResponse } from "next/server";
import { getScopedManagementAnalytics } from "@/modules/reporting/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { searchParams } = new URL(req.url);
    const data = await getScopedManagementAnalytics(actor, {
      departmentId: searchParams.get("departmentId") ?? undefined,
      partnerGroupId: searchParams.get("partnerGroupId") ?? undefined,
      courseCode: searchParams.get("courseCode") ?? undefined,
      fromIso: searchParams.get("from") ?? undefined,
      toIso: searchParams.get("to") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
