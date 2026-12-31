import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export interface CertificateRenderInput {
  certificateId: string;
  learnerFullName: string;
  learnerLmsId: string;
  courseCode: string;
  courseTitleEn: string;
  courseTitleLocalized?: string;
  courseVersionNumber: number;
  completedAtIso: string;
  bestMcqScorePct?: number;
  practicalGrade?: string;
  isPlaceholderTemplate?: boolean;
}

/**
 * Generates a clean downloadable PDF certificate using pdf-lib.
 * - Placeholder Senu Cabs & Tours blue/green layout until official brand assets (DEC-01) are supplied.
 * - No public QR verification or expiry fields (explicitly excluded from v1.0).
 * - ASCII-safe normalization for built-in StandardFonts; full Sinhala/Tamil TTF embedding
 *   activates automatically once NotoSansSinhala/Tamil TTF assets are approved and bundled.
 */
function toPdfSafeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, "").trim();
}

export async function generateCertificatePdfBytes(
  input: CertificateRenderInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([841.89, 595.28]); // A4 Landscape
  const { width, height } = page.getSize();

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Outer Senu blue/green placeholder frame
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: rgb(0.043, 0.31, 0.424), // #0b4f6c
    borderWidth: 4,
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: rgb(0.059, 0.616, 0.463), // #0f9d76
    borderWidth: 1.5,
  });

  // Header
  const centerText = (
    text: string,
    y: number,
    size: number,
    font = fontRegular,
    color = rgb(0.06, 0.09, 0.16)
  ) => {
    const safe = toPdfSafeAscii(text) || text;
    const textWidth = font.widthOfTextAtSize(safe, size);
    page.drawText(safe, {
      x: (width - textWidth) / 2,
      y,
      size,
      font,
      color,
    });
  };

  centerText(
    "SENU CABS & TOURS  |  SENU LEARNING ACADEMY",
    height - 95,
    14,
    fontBold,
    rgb(0.043, 0.31, 0.424)
  );
  centerText(
    "CERTIFICATE OF COMPLETION",
    height - 145,
    30,
    fontBold,
    rgb(0.059, 0.616, 0.463)
  );
  centerText("This certifies that", height - 195, 13, fontRegular, rgb(0.28, 0.33, 0.41));

  centerText(input.learnerFullName, height - 240, 26, fontBold, rgb(0.06, 0.09, 0.16));
  centerText(
    `LMS ID: ${input.learnerLmsId}`,
    height - 266,
    11,
    fontRegular,
    rgb(0.28, 0.33, 0.41)
  );

  centerText(
    "has successfully satisfied all 4 mandatory completion gates for",
    height - 308,
    13,
    fontRegular,
    rgb(0.28, 0.33, 0.41)
  );
  centerText(
    `${input.courseTitleEn} (${input.courseCode} - v${input.courseVersionNumber})`,
    height - 344,
    18,
    fontBold,
    rgb(0.043, 0.31, 0.424)
  );

  const metricsLine = [
    input.bestMcqScorePct !== undefined ? `MCQ Score: ${input.bestMcqScorePct}%` : null,
    input.practicalGrade ? `Practical Grade: ${input.practicalGrade}` : null,
    `Completed (Asia/Colombo): ${new Date(input.completedAtIso).toLocaleDateString("en-GB", {
      timeZone: "Asia/Colombo",
    })}`,
  ]
    .filter(Boolean)
    .join("   |   ");

  centerText(metricsLine, height - 392, 11, fontRegular, rgb(0.2, 0.25, 0.33));

  // Footer metadata
  page.drawText(`Certificate ID: ${input.certificateId}`, {
    x: 64,
    y: 74,
    size: 10,
    font: fontBold,
    color: rgb(0.043, 0.31, 0.424),
  });

  if (input.isPlaceholderTemplate !== false) {
    page.drawText("DRAFT TEMPLATE — PENDING OFFICIAL SENU BRANDING APPROVAL (DEC-01)", {
      x: width - 430,
      y: 74,
      size: 9,
      font: fontRegular,
      color: rgb(0.55, 0.35, 0.05),
    });
  }

  return pdfDoc.save();
}
