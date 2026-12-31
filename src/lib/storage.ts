import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { GridFSBucket, ObjectId } from "mongodb";
import { getDb } from "./db";
import { getEnv } from "./env";
import { sha256Hex } from "./crypto";
import { AuthError } from "@/modules/rbac/guard";

export type FileCategory = "profile_photo" | "course_material" | "practical_evidence";

export interface StoredFileMeta {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: "UNSCANNED_DEV" | "PENDING" | "CLEAN";
  originalExt: string;
}

const MAX_SIZES: Record<FileCategory, number> = {
  profile_photo: 5 * 1024 * 1024, // 5 MB
  course_material: 10 * 1024 * 1024, // 10 MB
  practical_evidence: 10 * 1024 * 1024, // 10 MB
};

/**
 * Magic-byte signature detection to prevent spoofed file extensions/MIME types.
 */
export function detectFileSignature(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 4) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  // WAV: RIFF....WAVE
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return { mime: "audio/wav", ext: "wav" };
  }
  // MP3: ID3 tag or MPEG frame sync
  if (
    buf.subarray(0, 3).toString("ascii") === "ID3" ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  // M4A / MP4 audio: ....ftyp
  if (buf.length >= 8 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    return { mime: "audio/mp4", ext: "m4a" };
  }
  // OGG: OggS
  if (buf.subarray(0, 4).toString("ascii") === "OggS") {
    return { mime: "audio/ogg", ext: "ogg" };
  }
  // PDF: %PDF
  if (buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return { mime: "application/pdf", ext: "pdf" };
  }
  // DOCX (ZIP header PK\x03\x04)
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return {
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ext: "docx",
    };
  }

  return null;
}

const ALLOWED_MIMES: Record<FileCategory, Set<string>> = {
  profile_photo: new Set(["image/jpeg", "image/png", "image/webp"]),
  course_material: new Set([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/webp",
    "audio/mpeg",
    "audio/wav",
    "audio/mp4",
    "audio/ogg",
  ]),
  practical_evidence: new Set([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
  ]),
};

export async function savePrivateFile(
  category: FileCategory,
  buffer: Buffer
): Promise<StoredFileMeta> {
  const env = getEnv();
  if (buffer.length === 0) {
    throw new AuthError("Empty file upload is not allowed.", 400, "EMPTY_FILE");
  }
  if (buffer.length > MAX_SIZES[category]) {
    throw new AuthError(
      `File exceeds maximum allowed size of ${Math.round(MAX_SIZES[category] / (1024 * 1024))} MB.`,
      400,
      "FILE_TOO_LARGE"
    );
  }

  const detected = detectFileSignature(buffer);
  if (!detected || !ALLOWED_MIMES[category].has(detected.mime)) {
    throw new AuthError(
      "Unsupported or mismatched file type signature.",
      400,
      "UNSUPPORTED_FILE_TYPE"
    );
  }

  const sha256 = sha256Hex(buffer);

  const useGridFs =
    env.STORAGE_ADAPTER === "mongodb_gridfs" ||
    (env.STORAGE_ADAPTER === "dev_local" &&
      Boolean(env.MONGODB_URI) &&
      env.NODE_ENV !== "test");

  if (useGridFs) {
    const db = await getDb();
    const bucket = new GridFSBucket(db, { bucketName: "privateFiles" });
    const filename = `${category}/${crypto.randomUUID()}.${detected.ext}`;
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        category,
        mimeType: detected.mime,
        sha256,
        originalExt: detected.ext,
      },
    });

    await new Promise<void>((resolve, reject) => {
      Readable.from(buffer)
        .pipe(uploadStream)
        .on("error", reject)
        .on("finish", () => resolve());
    });

    return {
      storageKey: `gridfs:${uploadStream.id.toHexString()}`,
      mimeType: detected.mime,
      sizeBytes: buffer.length,
      sha256,
      scanStatus: "UNSCANNED_DEV",
      originalExt: detected.ext,
    };
  }

  const storageKey = `${category}/${crypto.randomUUID()}.${detected.ext}`;

  if (env.STORAGE_ADAPTER === "dev_local") {
    const baseDir =
      process.env.VERCEL === "1"
        ? "/tmp/senu-lms-private-uploads"
        : path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.LOCAL_STORAGE_DIR);
    const fullPath = path.join(/*turbopackIgnore: true*/ baseDir, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return {
      storageKey,
      mimeType: detected.mime,
      sizeBytes: buffer.length,
      sha256,
      scanStatus: "UNSCANNED_DEV",
      originalExt: detected.ext,
    };
  }

  throw new Error(
    "Cloudflare R2 / S3 storage adapter requires owner-approved credentials before production use."
  );
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  if (storageKey.startsWith("gridfs:")) {
    const idHex = storageKey.slice("gridfs:".length);
    if (!ObjectId.isValid(idHex)) {
      throw new AuthError("Invalid GridFS file ID.", 400, "INVALID_ID");
    }
    const db = await getDb();
    const bucket = new GridFSBucket(db, { bucketName: "privateFiles" });
    const chunks: Buffer[] = [];
    try {
      await new Promise<void>((resolve, reject) => {
        bucket
          .openDownloadStream(new ObjectId(idHex))
          .on("data", (chunk: Buffer) => chunks.push(chunk))
          .on("error", reject)
          .on("end", () => resolve());
      });
    } catch {
      throw new AuthError("File not found in storage.", 404, "FILE_NOT_FOUND");
    }
    return Buffer.concat(chunks);
  }

  const env = getEnv();
  // Prevent path traversal
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new Error("Invalid storage key.");
  }

  if (env.STORAGE_ADAPTER === "dev_local" || env.STORAGE_ADAPTER === "mongodb_gridfs") {
    const baseDir =
      process.env.VERCEL === "1"
        ? "/tmp/senu-lms-private-uploads"
        : path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.LOCAL_STORAGE_DIR);
    const fullPath = path.resolve(/*turbopackIgnore: true*/ baseDir, storageKey);
    if (!fullPath.startsWith(baseDir)) {
      throw new Error("Invalid storage path.");
    }
    try {
      return await fs.readFile(fullPath);
    } catch {
      throw new AuthError(
        "File not found on this server. Please re-upload the file to store it in MongoDB GridFS.",
        404,
        "FILE_NOT_FOUND"
      );
    }
  }

  throw new Error("Cloudflare R2 / S3 read adapter not configured.");
}
