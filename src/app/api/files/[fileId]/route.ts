import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db";
import { readPrivateFile } from "@/lib/storage";
import { AuthError, assertScopedAccess } from "@/modules/rbac/guard";
import { handleApiError, requireApiActor } from "@/modules/identity/http";
import type { UserDoc } from "@/modules/identity/service";

interface FileAssetDoc {
  _id?: ObjectId;
  storageKey: string;
  ownerUserId?: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { fileId } = await context.params;
    if (!ObjectId.isValid(fileId)) {
      throw new AuthError("Invalid file ID.", 400, "INVALID_ID");
    }

    const assetsCol = await getCollection<FileAssetDoc>("fileAssets");
    const asset = await assetsCol.findOne({ _id: new ObjectId(fileId) });
    if (!asset) throw new AuthError("File not found.", 404, "NOT_FOUND");

    // Enforce strict ownership or scoped Supervisor/Admin access
    if (
      asset.category !== "course_material" &&
      asset.ownerUserId &&
      asset.ownerUserId !== actor.userId
    ) {
      const usersCol = await getCollection<UserDoc>("users");
      const owner = ObjectId.isValid(asset.ownerUserId)
        ? await usersCol.findOne({ _id: new ObjectId(asset.ownerUserId) })
        : null;
      await assertScopedAccess(actor, {
        userId: asset.ownerUserId,
        departmentId: owner?.placement.departmentId,
        teamId: owner?.placement.teamId,
        partnerGroupId: owner?.placement.partnerGroupId,
        batchId: owner?.placement.batchId,
      });
    }

    const buf = await readPrivateFile(asset.storageKey);
    const isImage = asset.mimeType.startsWith("image/");
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": isImage ? "inline" : "attachment",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
