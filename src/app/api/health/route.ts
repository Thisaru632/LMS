import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "senu-training-academy",
    phase: "phase-01",
    timestampUtc: new Date().toISOString(),
  });
}
