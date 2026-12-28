import { describe, expect, it } from "vitest";
import {
  computeNicBlindIndex,
  decryptPii,
  encryptPii,
  hashPassword,
  isValidSriLankanNic,
  maskNic,
  verifyPassword,
} from "@/lib/crypto";
import { detectFileSignature } from "@/lib/storage";

describe("Security Crypto & File Signature Controls", () => {
  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("SenuAcademy@2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("SenuAcademy@2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPass@2026", hash)).toBe(false);
  });

  it("validates, masks, and blind-indexes Sri Lankan NICs", () => {
    expect(isValidSriLankanNic("912345678v")).toBe(true);
    expect(isValidSriLankanNic("199123456789")).toBe(true);
    expect(isValidSriLankanNic("12345")).toBe(false);
    expect(maskNic("912345678v")).toBe("******678V");
    expect(computeNicBlindIndex("912345678v")).toBe(
      computeNicBlindIndex("912345678V")
    );
  });

  it("encrypts and decrypts PII with AES-256-GCM", () => {
    const encrypted = encryptPii("123 Galle Road, Colombo 03");
    expect(encrypted.ct).not.toContain("Colombo");
    expect(decryptPii(encrypted)).toBe("123 Galle Road, Colombo 03");
  });

  it("detects valid image/PDF signatures and rejects spoofed executables", () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pdfBuf = Buffer.from("%PDF-1.7\n", "ascii");
    const exeBuf = Buffer.from("MZ\x90\x00\x03\x00", "binary");

    expect(detectFileSignature(jpegBuf)?.mime).toBe("image/jpeg");
    expect(detectFileSignature(pdfBuf)?.mime).toBe("application/pdf");
    expect(detectFileSignature(exeBuf)).toBeNull();
  });
});
