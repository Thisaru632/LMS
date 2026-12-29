import { NextRequest, NextResponse } from "next/server";
import {
  ORG_ENTITY_TYPES,
  updateOrgEntity,
  updateOrgEntitySchema,
  type OrgEntityType,
} from "@/modules/organization/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

function parseEntityType(raw: string): OrgEntityType | null {
  return (ORG_ENTITY_TYPES as readonly string[]).includes(raw)
    ? (raw as OrgEntityType)
    : null;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ entity: string; id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { entity, id } = await context.params;
    const entityType = parseEntityType(entity);
    if (!entityType) {
      return NextResponse.json({ error: "Unknown organization entity." }, { status: 404 });
    }
    const parsed = updateOrgEntitySchema.parse(await req.json());
    const updated = await updateOrgEntity(actor, entityType, id, parsed);
    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
