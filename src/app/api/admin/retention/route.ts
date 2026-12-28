import { NextRequest, NextResponse } from "next/server";
import {
  listRetentionPolicies,
  upsertRetentionPolicy,
  upsertRetentionPolicySchema,
} from "@/modules/operations/retention";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET() {
  try {
    const actor = await requireApiActor();
    const items = await listRetentionPolicies(actor);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const parsed = upsertRetentionPolicySchema.parse(await req.json());
    const policy = await upsertRetentionPolicy(actor, parsed);
    return NextResponse.json({ policy });
  } catch (err) {
    return handleApiError(err);
  }
}
