import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { logoutSession } from "@/modules/identity/service";
import {
  clearSessionCookie,
  handleApiError,
  SESSION_COOKIE_NAME,
} from "@/modules/identity/http";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await logoutSession(token);
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
