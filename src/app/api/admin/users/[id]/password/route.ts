import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminResetUserPassword } from "@/modules/identity/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const schema = z
  .object({
    password: z.string().min(4).max(128),
    reason: z.string().trim().min(3).max(300).optional(),
  })
  .strict();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { id } = await context.params;
    const parsed = schema.parse(await req.json());
    const result = await adminResetUserPassword(
      actor,
      id,
      parsed.password,
      parsed.reason
    );
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
