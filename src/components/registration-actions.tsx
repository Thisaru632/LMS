"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RegistrationRowActions({
  registrationId,
  fullName,
  requestedUserType,
}: {
  registrationId: string;
  fullName: string;
  requestedUserType: "EMPLOYEE" | "PARTNER_COORDINATOR";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "approve" | "reject">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvedInfo, setApprovedInfo] = useState<{
    lmsId: string;
    username: string;
  } | null>(null);

  const [role, setRole] = useState<
    "EMPLOYEE" | "PARTNER_COORDINATOR" | "SUPERVISOR" | "MANAGEMENT" | "ADMIN"
  >(requestedUserType);
  const [departmentId, setDepartmentId] = useState(
    requestedUserType === "EMPLOYEE" ? "CALL_CENTER" : ""
  );
  const [partnerGroupId, setPartnerGroupId] = useState(
    requestedUserType === "PARTNER_COORDINATOR" ? "PARTNER_PROG" : ""
  );
  const [externalId, setExternalId] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  async function submitApprove(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/registrations/${encodeURIComponent(registrationId)}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role,
            ...(departmentId.trim() ? { departmentId: departmentId.trim() } : {}),
            ...(partnerGroupId.trim()
              ? { partnerGroupId: partnerGroupId.trim() }
              : {}),
            ...(externalId.trim() ? { externalId: externalId.trim() } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Approval failed.");
        return;
      }
      setApprovedInfo({ lmsId: data.lmsId, username: data.username });
      router.refresh();
    } catch {
      setError("Network error while approving.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/registrations/${encodeURIComponent(registrationId)}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: rejectReason.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Rejection failed.");
        return;
      }
      setMode("idle");
      router.refresh();
    } catch {
      setError("Network error while rejecting.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="accent" onClick={() => setMode("approve")}>
          <Check className="h-3.5 w-3.5" />
          Approve
        </Button>
        <Button size="sm" variant="outline" onClick={() => setMode("reject")}>
          <X className="h-3.5 w-3.5" />
          Reject
        </Button>
      </div>

      {mode === "approve" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[var(--brand-primary)]">
              Approve Registration
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Applicant: <strong>{fullName}</strong>
            </p>

            {approvedInfo ? (
              <div className="mt-4 space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <p className="font-semibold">Approved successfully!</p>
                <p>
                  LMS ID: <strong className="font-mono">{approvedInfo.lmsId}</strong>
                </p>
                <p>
                  Username:{" "}
                  <strong className="font-mono">{approvedInfo.username}</strong>
                </p>
                <p className="text-xs">
                  A single-use password setup link was generated (check{" "}
                  <code>.dev-mailbox/</code> in local dev).
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    setApprovedInfo(null);
                    setMode("idle");
                  }}
                >
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={submitApprove} className="mt-4 space-y-3">
                {error && (
                  <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold">Assigned Role *</label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(
                        e.target.value as
                          | "EMPLOYEE"
                          | "PARTNER_COORDINATOR"
                          | "SUPERVISOR"
                          | "MANAGEMENT"
                          | "ADMIN"
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                  >
                    <option value="EMPLOYEE">Employee (Call Center)</option>
                    <option value="PARTNER_COORDINATOR">Partner Coordinator</option>
                    <option value="SUPERVISOR">Supervisor / Trainer</option>
                    <option value="MANAGEMENT">Management (Read-Only)</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold">
                    Department Code (Optional)
                  </label>
                  <input
                    placeholder="e.g. CALL_CENTER"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold">
                    Partner Group Code (Optional)
                  </label>
                  <input
                    placeholder="e.g. PARTNER_PROG"
                    value={partnerGroupId}
                    onChange={(e) => setPartnerGroupId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold">
                    Existing Employee / Partner ID (Optional)
                  </label>
                  <input
                    placeholder="e.g. EMP-204"
                    value={externalId}
                    onChange={(e) => setExternalId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMode("idle")}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="accent" disabled={busy}>
                    {busy ? "Approving..." : "Confirm Approve"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {mode === "reject" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-red-700">Reject Registration</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Applicant: <strong>{fullName}</strong>
            </p>
            <form onSubmit={submitReject} className="mt-4 space-y-3">
              {error && (
                <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold">
                  Rejection Reason (min 5 chars) *
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMode("idle")}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={busy}>
                  {busy ? "Rejecting..." : "Confirm Reject"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
