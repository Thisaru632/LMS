import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { reactivateUser, suspendUser } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const actionSchema = z
  .object({
    action: z.enum(["suspend", "reactivate"]),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = actionSchema.parse(await req.json());
    const result =
      parsed.action === "suspend"
        ? await suspendUser(actor, id, parsed.reason)
        : await reactivateUser(actor, id, parsed.reason);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
