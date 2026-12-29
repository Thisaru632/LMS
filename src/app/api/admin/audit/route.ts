import { NextRequest, NextResponse } from "next/server";
import { listAuditLogs } from "@/modules/audit/service";
import { assertPermission } from "@/modules/rbac/guard";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    assertPermission(actor, "audit:read");
    const { searchParams } = new URL(req.url);
    const data = await listAuditLogs({
      action: searchParams.get("action") ?? undefined,
      resourceType: searchParams.get("resourceType") ?? undefined,
      page: Number(searchParams.get("page") ?? 1),
      limit: Number(searchParams.get("limit") ?? 25),
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
