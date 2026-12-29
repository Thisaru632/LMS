import { NextRequest, NextResponse } from "next/server";
import { renderAuthorizedCertificatePdf } from "@/modules/completion/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ certificateId: string }> }
) {
  try {
    const actor = await requireApiActor();
    const { certificateId } = await context.params;
    const { pdfBytes, filename } = await renderAuthorizedCertificatePdf(
      actor,
      certificateId
    );
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
