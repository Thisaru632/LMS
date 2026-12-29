import { NextRequest, NextResponse } from "next/server";
import { listUsersMasked, type UserStatus } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import type { RoleCode } from "@/modules/rbac/types";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { searchParams } = new URL(req.url);
    const status = (searchParams.get("status") ?? undefined) as UserStatus | undefined;
    const role = (searchParams.get("role") ?? undefined) as RoleCode | undefined;
    const page = Number(searchParams.get("page") ?? 1);
    const limit = Number(searchParams.get("limit") ?? 20);
    const data = await listUsersMasked(actor, { status, role, page, limit });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
