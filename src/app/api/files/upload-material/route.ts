import { NextRequest, NextResponse } from "next/server";
import { savePrivateFile } from "@/lib/storage";
import { getCollection } from "@/lib/db";
import { assertPermission } from "@/modules/rbac/guard";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    assertPermission(actor, "courses:manage");

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Document file is required." }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const stored = await savePrivateFile("course_material", buf);

    const assetsCol = await getCollection("fileAssets");
    const inserted = await assetsCol.insertOne({
      storageKey: stored.storageKey,
      ownerUserId: actor.userId,
      category: "course_material",
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      scanStatus: stored.scanStatus,
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        fileId: inserted.insertedId.toHexString(),
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
