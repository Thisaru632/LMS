"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { LocaleSwitcher } from "@/components/locale-switcher";

export default function ForgotPasswordPage() {
  const { locale } = useParams<{ locale: string }>();
  const t = useTranslations();

  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        return;
      }
      setMessage(
        data.message ??
          "If an active account matches, a single-use password reset link has been sent."
      );
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LocaleSwitcher currentLocale={locale} />
      </div>
      <main className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold">{t("auth.forgotPassword")}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t("auth.loginSubtitle")}
        </p>

        {message ? (
          <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
            <p>{message}</p>
            <Link
              href={`/${locale}/login`}
              className="mt-3 inline-block font-semibold underline"
            >
              {t("nav.login")}
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="identifier" className="block text-sm font-medium">
                {t("auth.identifierLabel")}
              </label>
              <input
                id="identifier"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "..." : "Send Reset Link"}
            </Button>
          </form>
        )}

        <div className="mt-5 text-center text-sm">
          <Link href={`/${locale}/login`} className="text-[var(--brand-primary)] hover:underline">
            {t("nav.login")}
          </Link>
        </div>
      </main>
    </div>
  );
}
