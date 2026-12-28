import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getCollection } from "@/lib/db";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

const localeSchema = z.object({
  locale: z.enum(["en", "si", "ta"]),
});

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { locale } = localeSchema.parse(await req.json());
    if (ObjectId.isValid(actor.userId) && actor.lmsId !== "LMS-PREVIEW") {
      const users = await getCollection("users");
      await users.updateOne(
        { _id: new ObjectId(actor.userId) },
        { $set: { preferredLocale: locale, updatedAt: new Date() } }
      );
    }
    return NextResponse.json({ ok: true, preferredLocale: locale });
  } catch (err) {
    return handleApiError(err);
  }
}
