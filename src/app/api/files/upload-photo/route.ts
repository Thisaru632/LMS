import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { savePrivateFile } from "@/lib/storage";
import { getCollection } from "@/lib/db";
import { handleApiError } from "@/modules/identity/http";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`upload-photo:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Profile photo file is required." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const stored = await savePrivateFile("profile_photo", Buffer.from(arrayBuffer));

    const assetsCol = await getCollection("fileAssets");
    const inserted = await assetsCol.insertOne({
      storageKey: stored.storageKey,
      category: "profile_photo",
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
