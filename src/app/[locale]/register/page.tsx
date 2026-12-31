"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";

export default function RegisterPage() {
  const { locale } = useParams<{ locale: string }>();
  const t = useTranslations();

  const [form, setForm] = useState({
    fullName: "",
    nic: "",
    dob: "",
    mobile: "",
    whatsapp: "",
    email: "",
    residentialAddress: "",
    requestedUserType: "EMPLOYEE" as "EMPLOYEE" | "PARTNER_COORDINATOR",
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!photoFile) {
      setError("Profile photo is required.");
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", photoFile);
      const uploadRes = await fetch("/api/files/upload-photo", {
        method: "POST",
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        setError(uploadData.error ?? "Photo upload failed.");
        return;
      }

      const regRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          profilePhotoFileId: uploadData.fileId,
        }),
      });
      const regData = await regRes.json();
      if (!regRes.ok) {
        const detail = Array.isArray(regData.issues)
          ? regData.issues
              .map((i: { path?: string; message?: string }) =>
                i.path ? `${i.path}: ${i.message}` : i.message
              )
              .join(" | ")
          : null;
        setError(
          detail
            ? `${regData.error} (${detail})`
            : regData.error ?? "Registration submission failed."
        );
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error while submitting registration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="mb-6 flex w-full max-w-2xl items-center justify-between">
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

      <main className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          {t("auth.registerTitle")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t("auth.registerSubtitle")}
        </p>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">{t("auth.registrationSuccess")}</p>
                <Link
                  href={`/${locale}/login`}
                  className="mt-3 inline-block text-sm font-semibold text-[var(--brand-primary)] underline"
                >
                  {t("nav.login")}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {error && (
              <div
                role="alert"
                className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="fullName" className="block text-sm font-medium">
                {t("auth.fullName")} *
              </label>
              <input
                id="fullName"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="nic" className="block text-sm font-medium">
                {t("auth.nic")} *
              </label>
              <input
                id="nic"
                required
                placeholder="199512345678 / 951234567V"
                value={form.nic}
                onChange={(e) => setForm({ ...form, nic: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="dob" className="block text-sm font-medium">
                {t("auth.dob")} *
              </label>
              <input
                id="dob"
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mobile" className="block text-sm font-medium">
                {t("auth.mobile")} *
              </label>
              <input
                id="mobile"
                type="tel"
                required
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="whatsapp" className="block text-sm font-medium">
                {t("auth.whatsapp")} *
              </label>
              <input
                id="whatsapp"
                type="tel"
                required
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="email" className="block text-sm font-medium">
                {t("auth.email")} *
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="residentialAddress" className="block text-sm font-medium">
                {t("auth.residentialAddress")} *
              </label>
              <textarea
                id="residentialAddress"
                rows={2}
                required
                value={form.residentialAddress}
                onChange={(e) =>
                  setForm({ ...form, residentialAddress: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="requestedUserType" className="block text-sm font-medium">
                {t("auth.requestedUserType")} *
              </label>
              <select
                id="requestedUserType"
                value={form.requestedUserType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    requestedUserType: e.target.value as
                      | "EMPLOYEE"
                      | "PARTNER_COORDINATOR",
                  })
                }
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2.5 text-sm"
              >
                <option value="EMPLOYEE">{t("auth.employeeOption")}</option>
                <option value="PARTNER_COORDINATOR">{t("auth.partnerOption")}</option>
              </select>
            </div>

            <div>
              <label htmlFor="profilePhoto" className="block text-sm font-medium">
                {t("auth.profilePhoto")} *
              </label>
              <input
                id="profilePhoto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 pt-2 flex items-center justify-between gap-4">
              <Link
                href={`/${locale}/login`}
                className="text-sm font-medium text-[var(--text-muted)] hover:underline"
              >
                {t("nav.login")}
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? "..." : t("auth.submitRegistration")}
              </Button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
