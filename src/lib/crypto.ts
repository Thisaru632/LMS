import crypto from "crypto";
import { getEnv } from "./env";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

export interface EncryptedField {
  v: number;
  iv: string;
  tag: string;
  ct: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, key) => {
        if (err) reject(err);
        else resolve(key);
      }
    );
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const [, nStr, rStr, pStr, salt, expectedHex] = parts;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  const expectedBuf = Buffer.from(expectedHex, "hex");

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expectedBuf.length, { N, r, p }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string | Buffer): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Normalizes Sri Lankan NIC formats:
 * - Old format: 9 digits + V or X (e.g., 912345678V)
 * - New format: 12 digits (e.g., 199123456789)
 */
export function normalizeNic(nic: string): string {
  return nic.trim().replace(/\s+/g, "").toUpperCase();
}

export function isValidSriLankanNic(nic: string): boolean {
  const norm = normalizeNic(nic);
  return /^(\d{9}[VX]|\d{12})$/.test(norm);
}

export function computeNicBlindIndex(nic: string): string {
  const env = getEnv();
  const key = Buffer.from(env.NIC_INDEX_KEY, "hex");
  return crypto
    .createHmac("sha256", key)
    .update(normalizeNic(nic))
    .digest("hex");
}

export function maskNic(nic: string): string {
  const norm = normalizeNic(nic);
  if (norm.length <= 4) return "****";
  return `${"*".repeat(norm.length - 4)}${norm.slice(-4)}`;
}

export function encryptPii(plaintext: string): EncryptedField {
  const env = getEnv();
  const key = Buffer.from(env.PII_ENCRYPTION_KEY, "hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ct: encrypted.toString("base64"),
  };
}

export function decryptPii(field: EncryptedField): string {
  const env = getEnv();
  const key = Buffer.from(env.PII_ENCRYPTION_KEY, "hex");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(field.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(field.tag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(field.ct, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
