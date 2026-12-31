"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  X,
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
  const pathname = usePathname();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(`/${locale}/login`);
    router.refresh();
  }

  const isAdmin = actor.role === "SUPER_ADMIN" || actor.role === "ADMIN";

  const navItems = [
    { href: `/${locale}/dashboard`, label: t("nav.dashboard"), icon: LayoutDashboard, show: true },
    { href: `/${locale}/courses`, label: t("nav.courses"), icon: BookOpen, show: true },
    { href: `/${locale}/exams`, label: "Exams", icon: ClipboardList, show: true },
    { href: `/${locale}/calendar`, label: "Calendar", icon: Calendar, show: true },
    { href: `/${locale}/certificates`, label: "Certificates", icon: Award, show: true },
    {
      href: `/${locale}/supervisor/queue`,
      label: "Supervisor Queue",
      icon: ClipboardCheck,
      show: actor.role === "SUPERVISOR" || actor.role === "SUPER_ADMIN",
    },
    {
      href: `/${locale}/reports`,
      label: "Reports",
      icon: BarChart3,
      show: isAdmin || actor.role === "MANAGEMENT" || actor.role === "SUPERVISOR",
    },
    { href: `/${locale}/admin/registrations`, label: t("nav.registrations"), icon: UserCheck, show: isAdmin },
    {
      href: `/${locale}/admin/users`,
      label: t("nav.users"),
      icon: Users,
      show: isAdmin || actor.role === "SUPERVISOR",
    },
    { href: `/${locale}/admin/organization`, label: t("nav.organization"), icon: Building2, show: isAdmin },
    { href: `/${locale}/admin/audit`, label: t("nav.audit"), icon: ShieldCheck, show: actor.role === "SUPER_ADMIN" },
    { href: `/${locale}/profile`, label: "Profile", icon: User, show: true },
  ].filter((i) => i.show);

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          pathname === item.href ||
          (item.href !== `/${locale}/dashboard` && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            title={isCollapsed ? item.label : undefined}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
              isActive
                ? "bg-[var(--brand-primary)] text-white shadow-xs"
                : "text-[var(--text-primary)] hover:bg-slate-100 hover:text-[var(--brand-primary)]"
            } ${isCollapsed ? "justify-center px-2" : ""}`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? "text-white" : "text-[var(--brand-accent)]"
              }`}
              aria-hidden="true"
            />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-bg)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      {actor.lmsId === "LMS-PREVIEW" && (
        <div className="bg-amber-500 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
          LOCAL DEV PREVIEW ONLY — Login temporarily bypassed (no database connected). Strictly disabled in production.
        </div>
      )}

      <div className="flex flex-1">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-[var(--border-subtle)] bg-white transition-all duration-200 ${
            collapsed ? "w-16" : "w-56"
          }`}
        >
          <div
            className={`flex items-center border-b border-[var(--border-subtle)] px-3 py-3.5 ${
              collapsed ? "justify-center" : "justify-between"
            }`}
          >
            <Link
              href={`/${locale}`}
              title="Go to Home"
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white shadow-xs">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--brand-primary)]">
                    {t("brand.name")}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {t("brand.company")}
                  </p>
                </div>
              )}
            </Link>

            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--brand-primary)] cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {collapsed && (
            <div className="flex justify-center border-b border-[var(--border-subtle)] py-2">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--brand-primary)] cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {renderNavLinks(collapsed)}

          <div className="border-t border-[var(--border-subtle)] p-3">
            {!collapsed ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {actor.fullName}
                  </p>
                  <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                    {actor.lmsId} · {actor.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={t("nav.logout")}
                  aria-label={t("nav.logout")}
                  className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                title={t("nav.logout")}
                aria-label={t("nav.logout")}
                className="mx-auto flex rounded-lg p-2 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Slide-Over Sidebar Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
                <Link
                  href={`/${locale}`}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--brand-primary)]">
                      {t("brand.name")}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {t("brand.company")}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNavLinks(false)}
              <div className="border-t border-[var(--border-subtle)] p-4">
                <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  {t("nav.logout")}
                </Button>
              </div>
            </aside>
          </div>
        )}

        {/* Right Content Column (Compact Top Utility Bar + Main Content) */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="rounded-lg p-2 text-[var(--text-primary)] hover:bg-slate-100 lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link
                href={`/${locale}`}
                title={t("brand.name")}
                aria-label={t("brand.name")}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white shadow-xs lg:hidden"
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href={`/${locale}/notifications`}
                title="Notifications"
                aria-label="Notifications"
                className={`relative inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  pathname.startsWith(`/${locale}/notifications`)
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-white text-[var(--text-primary)] hover:bg-slate-100 hover:text-[var(--brand-primary)]"
                }`}
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
              </Link>
              <LocaleSwitcher currentLocale={locale} />

              {/* Logged-in User Profile Picture + Name */}
              <Link
                href={`/${locale}/profile`}
                title={actor.fullName}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-slate-50/80 p-0.5 sm:py-1 sm:pl-1 sm:pr-3 hover:bg-slate-100 transition-colors"
              >
                {actor.profilePhotoFileId &&
                /^[0-9a-fA-F]{24}$/.test(actor.profilePhotoFileId) ? (
                  <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full border border-[var(--brand-primary)]/20 bg-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/files/${encodeURIComponent(actor.profilePhotoFileId)}`}
                      alt={actor.fullName}
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11px] font-bold text-white">
                    {actor.fullName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? "")
                      .join("") || "U"}
                  </span>
                )}
                <span className="hidden max-w-[140px] truncate text-xs font-semibold text-[var(--text-primary)] sm:inline">
                  {actor.fullName}
                </span>
              </Link>

              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="hidden sm:inline-flex"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t("nav.logout")}</span>
              </Button>
            </div>
          </header>

          <main id="main-content" className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
