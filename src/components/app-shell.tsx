"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import type { AuthActor } from "@/modules/rbac/types";
import { LocaleSwitcher } from "./locale-switcher";
import { Button } from "./ui/button";

export function AppShell({
  locale,
  actor,
  children,
}: {
  locale: string;
  actor: AuthActor;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(`/${locale}/login`);
    router.refresh();
  }

  const isAdmin = actor.role === "SUPER_ADMIN" || actor.role === "ADMIN";

  const navItems = [
    { href: `/${locale}/dashboard`, label: t("nav.dashboard"), icon: LayoutDashboard, show: true },
    { href: `/${locale}/courses`, label: t("nav.courses"), icon: BookOpen, show: true },
    { href: `/${locale}/calendar`, label: "Calendar", icon: Calendar, show: true },
    { href: `/${locale}/notifications`, label: "Notifications", icon: Bell, show: true },
    { href: `/${locale}/certificates`, label: "Certificates", icon: Award, show: true },
    { href: `/${locale}/supervisor/queue`, label: "Supervisor Queue", icon: ClipboardCheck, show: actor.role === "SUPERVISOR" || actor.role === "SUPER_ADMIN" },
    { href: `/${locale}/reports`, label: "Reports", icon: BarChart3, show: isAdmin || actor.role === "MANAGEMENT" || actor.role === "SUPERVISOR" },
    { href: `/${locale}/admin/registrations`, label: t("nav.registrations"), icon: UserCheck, show: isAdmin },
    { href: `/${locale}/admin/users`, label: t("nav.users"), icon: Users, show: isAdmin || actor.role === "SUPERVISOR" },
    { href: `/${locale}/admin/organization`, label: t("nav.organization"), icon: Building2, show: isAdmin },
    { href: `/${locale}/admin/audit`, label: t("nav.audit"), icon: ShieldCheck, show: actor.role === "SUPER_ADMIN" },
  ].filter((i) => i.show);

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur">
        {actor.lmsId === "LMS-PREVIEW" && (
          <div className="bg-amber-500 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
            LOCAL DEV PREVIEW ONLY — Login temporarily bypassed (no database connected). Strictly disabled in production.
          </div>
        )}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[var(--brand-primary)] tracking-tight">
                  {t("brand.name")}
                </span>
                <span className="hidden sm:inline-block rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-primary)]">
                  {t("brand.previewBadge")}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">{t("brand.company")}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LocaleSwitcher currentLocale={locale} />
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("nav.logout")}</span>
            </Button>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="border-t border-[var(--border-subtle)] bg-slate-50/70"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-white hover:text-[var(--brand-primary)] transition-colors"
                >
                  <Icon className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
