import { NextRequest, NextResponse } from "next/server";
import {
  exportAnalyticsExcel,
  exportAnalyticsPdf,
} from "@/modules/reporting/service";
import { handleApiError, requireApiActor } from "@/modules/identity/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireApiActor();
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") ?? "xlsx";
    const filters = {
      departmentId: searchParams.get("departmentId") ?? undefined,
      partnerGroupId: searchParams.get("partnerGroupId") ?? undefined,
      courseCode: searchParams.get("courseCode") ?? undefined,
      fromIso: searchParams.get("from") ?? undefined,
      toIso: searchParams.get("to") ?? undefined,
    };

    if (format === "pdf") {
      const pdfBytes = await exportAnalyticsPdf(actor, filters);
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="senu-lms-report.pdf"',
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }

    const xlsxBuf = await exportAnalyticsExcel(actor, filters);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="senu-lms-report.xlsx"',
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
