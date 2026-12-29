import { NextRequest, NextResponse } from "next/server";
import {
  createOrgEntity,
  listOrgEntities,
  ORG_ENTITY_TYPES,
  orgEntityInputSchema,
  type OrgEntityType,
} from "@/modules/organization/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

function parseEntityType(raw: string): OrgEntityType | null {
  return (ORG_ENTITY_TYPES as readonly string[]).includes(raw)
    ? (raw as OrgEntityType)
    : null;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ entity: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { entity } = await context.params;
    const entityType = parseEntityType(entity);
    if (!entityType) {
      return NextResponse.json({ error: "Unknown organization entity." }, { status: 404 });
    }
    const items = await listOrgEntities(actor, entityType);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ entity: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { entity } = await context.params;
    const entityType = parseEntityType(entity);
    if (!entityType) {
      return NextResponse.json({ error: "Unknown organization entity." }, { status: 404 });
    }
    const parsed = orgEntityInputSchema.parse(await req.json());
    const created = await createOrgEntity(actor, entityType, parsed);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
