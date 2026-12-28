import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getEnv } from "@/lib/env";
import { AuthError } from "@/modules/rbac/guard";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AuthActor,
} from "@/modules/rbac/types";
import { validateSession } from "./service";

export const SESSION_COOKIE_NAME = "senu_lms_session";

const DEV_PREVIEW_ACTOR: AuthActor = {
  userId: "000000000000000000000000",
  lmsId: "LMS-PREVIEW",
  username: "dev_preview_admin",
  email: "preview.admin@example.invalid",
  fullName: "[DEV PREVIEW] Senu Academy Owner",
  role: "SUPER_ADMIN",
  permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
  orgScope: { global: true },
  sessionId: "dev-preview-session",
  sessionVersion: 1,
};

export function isDevPreviewNoDb(): boolean {
  const env = getEnv();
  return env.NODE_ENV === "development" && env.DEV_PREVIEW_BYPASS_AUTH;
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const env = getEnv();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const env = getEnv();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentActor(): Promise<AuthActor | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    if (isDevPreviewNoDb()) {
      return DEV_PREVIEW_ACTOR;
    }
    return null;
  }
  return validateSession(rawToken);
}

export async function requireApiActor(): Promise<AuthActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new AuthError("Authentication required.", 401, "UNAUTHORIZED");
  }
  return actor;
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        code: "VALIDATION_ERROR",
        issues: err.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: "Internal server error.", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
