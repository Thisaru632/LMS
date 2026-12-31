"use client";

import { useState } from "react";
import { Clock, CheckCircle2, XCircle, Layers, Search } from "lucide-react";
import { RegistrationRowActions } from "./registration-actions";

export interface RegistrationItem {
  id: string;
  fullName: string;
  nicMasked: string;
  email: string;
  mobile: string;
  profilePhotoFileId?: string;
  requestedUserType: "EMPLOYEE" | "PARTNER_COORDINATOR";
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string;
}

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export function RegistrationsQueueView({
  items,
  canApprove,
}: {
  items: RegistrationItem[];
  canApprove: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");

  const counts = {
    ALL: items.length,
    PENDING: items.filter((i) => i.status === "PENDING").length,
    APPROVED: items.filter((i) => i.status === "APPROVED").length,
    REJECTED: items.filter((i) => i.status === "REJECTED").length,
  };

  const q = query.trim().toLowerCase();
  const filtered = items.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (
      q &&
      !r.fullName.toLowerCase().includes(q) &&
      !r.email.toLowerCase().includes(q) &&
      !r.nicMasked.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const filters: Array<{
    key: StatusFilter;
    label: string;
    icon: typeof Layers;
    activeClass: string;
  }> = [
    {
      key: "ALL",
      label: "All",
      icon: Layers,
      activeClass: "bg-[var(--brand-primary)] text-white shadow-xs",
    },
    {
      key: "PENDING",
      label: "Pending",
      icon: Clock,
      activeClass: "bg-amber-600 text-white shadow-xs",
    },
    {
      key: "APPROVED",
      label: "Approved",
      icon: CheckCircle2,
      activeClass: "bg-emerald-600 text-white shadow-xs",
    },
    {
      key: "REJECTED",
      label: "Rejected",
      icon: XCircle,
      activeClass: "bg-rose-600 text-white shadow-xs",
    },
  ];

  function statusBadge(status: RegistrationItem["status"]) {
    if (status === "APPROVED") {
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    }
    if (status === "REJECTED") {
      return "bg-rose-50 text-rose-700 border border-rose-200";
    }
    return "bg-amber-50 text-amber-800 border border-amber-200";
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Registration Approval Queue
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Applicant-selected type grants zero privileges until verified and assigned by Admin.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
          {filtered.length} of {items.length} record(s)
        </span>
      </div>

      {/* Filter bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter registrations by status"
          className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-1"
        >
          {filters.map(({ key, label, icon: Icon, activeClass }) => {
            const active = statusFilter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? activeClass
                    : "text-[var(--text-muted)] hover:bg-white hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-700"
                  }`}
                >
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, NIC..."
            aria-label="Search registrations"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-white py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <th className="py-2 pr-4">Photo</th>
              <th className="py-2 pr-4">Applicant</th>
              <th className="py-2 pr-4">NIC (Masked)</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Requested Type</th>
              <th className="py-2 pr-4">Status</th>
              {canApprove && <th className="py-2">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((r) => {
              const hasValidPhoto =
                r.profilePhotoFileId && /^[0-9a-fA-F]{24}$/.test(r.profilePhotoFileId);
              const initials = r.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? "")
                .join("");

              return (
              <tr key={r.id}>
                <td className="py-2.5 pr-4">
                  {hasValidPhoto ? (
                    <div className="h-9 w-9 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/files/${encodeURIComponent(r.profilePhotoFileId!)}`}
                        alt={r.fullName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-accent-soft)] text-xs font-bold text-[var(--brand-primary)]">
                      {initials || "U"}
                    </span>
                  )}
                </td>
                <td className="py-3 pr-4 font-medium">{r.fullName}</td>
                <td className="py-3 pr-4 font-mono text-xs">{r.nicMasked}</td>
                <td className="py-3 pr-4">{r.email}</td>
                <td className="py-3 pr-4 text-xs">{r.requestedUserType}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(
                      r.status
                    )}`}
                  >
                    {r.status}
                  </span>
                  {r.status === "REJECTED" && r.rejectionReason && (
                    <p className="mt-1 text-[11px] text-rose-700">
                      {r.rejectionReason}
                    </p>
                  )}
                </td>
                {canApprove && (
                  <td className="py-3">
                    {r.status === "PENDING" ? (
                      <RegistrationRowActions
                        registrationId={r.id}
                        fullName={r.fullName}
                        requestedUserType={r.requestedUserType}
                      />
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        {r.status === "APPROVED" ? "Approved" : "Rejected"}
                      </span>
                    )}
                  </td>
                )}
              </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={canApprove ? 7 : 6}
                  className="py-8 text-center text-[var(--text-muted)]"
                >
                  No {statusFilter === "ALL" ? "" : statusFilter.toLowerCase() + " "}
                  registrations found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
