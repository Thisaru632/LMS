import Link from "next/link";
import { redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import {
  User,
  Mail,
  Phone,
  MessageCircle,
  CreditCard,
  Hash,
  AtSign,
  ShieldCheck,
  Calendar,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import { getCollection } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import type { UserDoc } from "@/modules/identity/service";
import { AppShell } from "@/components/app-shell";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  const isSi = locale === "si";
  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;

  let userDoc: UserDoc | null = null;
  if (!preview && ObjectId.isValid(actor.userId)) {
    const usersCol = await getCollection<UserDoc>("users");
    userDoc = await usersCol.findOne({ _id: new ObjectId(actor.userId) });
  }

  const profilePhotoFileId = userDoc?.profile?.profilePhotoFileId;
  const hasValidPhoto =
    profilePhotoFileId && ObjectId.isValid(profilePhotoFileId);
  const mobile = userDoc?.profile?.mobile ?? "—";
  const whatsapp = userDoc?.profile?.whatsapp ?? "—";
  const nicMasked = userDoc?.profile?.nicMasked ?? "—";
  const status = userDoc?.status ?? "ACTIVE";
  const joinedDate = userDoc?.createdAt
    ? new Date(userDoc.createdAt).toLocaleDateString("en-GB", {
        timeZone: "Asia/Colombo",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

  const initials = actor.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="space-y-6">
        {/* Top Profile Cover & Identity Card */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs">
          {/* SENU Theme Gradient Banner */}
          <div className="h-24 sm:h-28 w-full bg-gradient-to-r from-[var(--brand-primary)] via-[#0d627d] to-[var(--brand-accent)]" />

          <div className="px-5 pb-6 sm:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
                {/* Overlapping Profile Avatar */}
                <div className="-mt-12 sm:-mt-14 shrink-0">
                  {hasValidPhoto ? (
                    <div className="h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-2xl border-4 border-white bg-slate-100 shadow-md">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/files/${encodeURIComponent(profilePhotoFileId)}`}
                        alt={actor.fullName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl border-4 border-white bg-[var(--brand-primary)] text-2xl font-bold text-white shadow-md">
                      {initials || "U"}
                    </div>
                  )}
                </div>

                {/* Name & Badges */}
                <div className="pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                      {actor.fullName}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono font-semibold text-[var(--brand-primary)]">
                      {actor.lmsId}
                    </span>
                    <span>·</span>
                    <span className="font-mono">@{actor.username}</span>
                    <span>·</span>
                    <span className="rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                      {actor.role}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href={`/${locale}/auth/forgot-password`}
                className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-[var(--border-subtle)] bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[var(--brand-primary)] hover:bg-slate-100 transition-colors sm:self-end"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSi ? "මුරපදය වෙනස් කරන්න" : "Reset Password"}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 2-Column Clean Detail Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Account Information */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 text-sm font-bold text-[var(--brand-primary)]">
              <User className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
              <span>{isSi ? "ගිණුම් විස්තර" : "Account Information"}</span>
            </h2>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "සම්පූර්ණ නම" : "Full Name"}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)] text-right">
                  {actor.fullName}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  LMS ID
                </dt>
                <dd className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                  {actor.lmsId}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "පරිශීලක නාමය" : "Username"}
                </dt>
                <dd className="font-mono text-xs font-medium text-[var(--text-primary)]">
                  @{actor.username}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "භූමිකාව (Role)" : "Role"}
                </dt>
                <dd className="rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                  {actor.role}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "සම්බන්ධ වූ දිනය" : "Member Since"}
                </dt>
                <dd className="text-xs font-medium text-[var(--text-primary)]">
                  {joinedDate}
                </dd>
              </div>
            </dl>
          </section>

          {/* Contact & Identity Details */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 text-sm font-bold text-[var(--brand-primary)]">
              <Mail className="h-4 w-4 text-[var(--brand-accent)]" aria-hidden="true" />
              <span>{isSi ? "සම්බන්ධතා සහ අනන්‍යතා විස්තර" : "Contact & Identity"}</span>
            </h2>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "විද්‍යුත් තැපෑල" : "Email Address"}
                </dt>
                <dd className="truncate font-medium text-[var(--text-primary)] text-right">
                  {actor.email}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "ජංගම දුරකථන" : "Mobile Number"}
                </dt>
                <dd className="font-mono text-xs font-medium text-[var(--text-primary)]">
                  {mobile}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp
                </dt>
                <dd className="font-mono text-xs font-medium text-[var(--text-primary)]">
                  {whatsapp}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSi ? "ජාතික හැඳුනුම්පත (NIC)" : "NIC Number"}
                </dt>
                <dd className="font-mono text-xs font-medium text-[var(--text-primary)]">
                  {nicMasked}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
