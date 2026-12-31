"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { GraduationCap, Lock, Mail } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const { locale } = useParams<{ locale: string }>();
  const router = useRouter();
  const t = useTranslations();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      router.push(`/${locale}/dashboard`);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link href={`/${locale}`} className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white shadow">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-bold text-[var(--brand-primary)]">{t("brand.name")}</p>
            <p className="text-xs text-[var(--text-muted)]">{t("brand.company")}</p>
          </div>
        </Link>
        <LocaleSwitcher currentLocale={locale} />
      </div>

      <main className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          {t("auth.loginTitle")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t("auth.loginSubtitle")}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="identifier"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              {t("auth.identifierLabel")}
            </label>
            <div className="relative mt-1">
              <Mail
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-white py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              {t("auth.passwordLabel")}
            </label>
            <div className="relative mt-1">
              <Lock
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-white py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "..." : t("auth.signInButton")}
          </Button>
          <div className="text-right">
            <Link
              href={`/${locale}/auth/forgot-password`}
              className="text-xs font-medium text-[var(--brand-primary)] hover:underline"
            >
              {t("auth.forgotPassword")}
            </Link>
          </div>
        </form>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-center text-sm text-[var(--text-muted)]">
          <p>{t("auth.needAccount")}</p>
          <Link
            href={`/${locale}/register`}
            className="mt-1 inline-block font-semibold text-[var(--brand-primary)] hover:underline"
          >
            {t("auth.registerLink")}
          </Link>
        </div>
      </main>
    </div>
  );
}
