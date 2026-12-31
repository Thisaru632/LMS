"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Ban,
  CheckCircle2,
  Trash2,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface DirectoryUserItem {
  id: string;
  lmsId: string;
  username: string;
  fullName: string;
  email: string;
  nicMasked: string;
  nic?: string;
  profilePhotoFileId?: string;
  role: string;
  status: string;
  hasPassword?: boolean;
}

export function UsersDirectoryTable({
  items,
  isSuperAdmin,
  currentUserId,
  preview,
}: {
  items: DirectoryUserItem[];
  isSuperAdmin: boolean;
  currentUserId: string;
  preview: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Change Password modal state
  const [pwTarget, setPwTarget] = useState<DirectoryUserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  // Enlarged profile photo preview state
  const [photoPreview, setPhotoPreview] = useState<{
    url: string;
    name: string;
  } | null>(null);

  async function handleStatusToggle(user: DirectoryUserItem) {
    const isSuspended = user.status === "SUSPENDED";
    const action = isSuspended ? "reactivate" : "suspend";
    const promptMsg = isSuspended
      ? `Reactivate account for "${user.fullName}" (@${user.username})?`
      : `Suspend account for "${user.fullName}" (@${user.username})? Active sessions will be revoked immediately.`;

    if (!window.confirm(promptMsg)) return;

    setError(null);
    setSuccess(null);
    setBusyId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: isSuspended
            ? "Reactivated by Super Admin"
            : "Suspended by Super Admin",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Status update failed.");
        return;
      }
      setSuccess(
        isSuspended
          ? `Account @${user.username} is now ACTIVE.`
          : `Account @${user.username} has been SUSPENDED.`
      );
      router.refresh();
    } catch {
      setError("Network error while updating user status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(user: DirectoryUserItem) {
    if (
      !window.confirm(
        `Permanently delete user "${user.fullName}" (${user.lmsId} / @${user.username})? This cannot be undone.`
      )
    ) {
      return;
    }

    setError(null);
    setSuccess(null);
    setBusyId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete user.");
        return;
      }
      setSuccess(`User @${user.username} deleted.`);
      router.refresh();
    } catch {
      setError("Network error while deleting user.");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    if (newPassword.trim().length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setSuccess(null);
    setBusyId(pwTarget.id);
    try {
      const res = await fetch(`/api/admin/users/${pwTarget.id}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: newPassword,
          reason: "Password updated by Super Admin",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update password.");
        return;
      }
      setSuccess(`Password updated for @${pwTarget.username}.`);
      setPwTarget(null);
      setNewPassword("");
      setConfirmPassword("");
      setShowPw(false);
      router.refresh();
    } catch {
      setError("Network error while updating password.");
    } finally {
      setBusyId(null);
    }
  }

  function statusBadgeClass(status: string) {
    if (status === "ACTIVE") {
      return "bg-emerald-50 text-emerald-800 border border-emerald-200";
    }
    if (status === "SUSPENDED") {
      return "bg-rose-50 text-rose-700 border border-rose-200";
    }
    return "bg-amber-50 text-amber-800 border border-amber-200";
  }

  const canAct = isSuperAdmin && !preview;

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Users Directory (Masked PII)
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Sensitive PII (full NIC, DOB, address) is encrypted at rest and masked in routine views.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
          {items.length} user(s)
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        >
          {success}
        </div>
      )}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <th className="py-2 pr-4">Photo</th>
              <th className="py-2 pr-4">LMS ID</th>
              <th className="py-2 pr-4">Username</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">NIC</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Password</th>
              {canAct && <th className="py-2">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {items.map((u) => {
              const isSelf = u.id === currentUserId;
              const isSuspended = u.status === "SUSPENDED";
              const isBusy = busyId === u.id;
              const hasValidPhotoId =
                u.profilePhotoFileId &&
                /^[0-9a-fA-F]{24}$/.test(u.profilePhotoFileId);
              const photoUrl =
                hasValidPhotoId && !preview
                  ? `/api/files/${encodeURIComponent(u.profilePhotoFileId!)}`
                  : null;
              const initials = u.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? "")
                .join("");

              return (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4">
                    {photoUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreview({ url: photoUrl, name: u.fullName })
                        }
                        className="block h-9 w-9 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-slate-100 cursor-pointer hover:ring-2 hover:ring-[var(--brand-primary)] transition"
                        title={`View ${u.fullName}'s photo`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoUrl}
                          alt={u.fullName}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-accent-soft)] text-xs font-bold text-[var(--brand-primary)]">
                        {initials || "U"}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold">
                    {u.lmsId}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs">@{u.username}</td>
                  <td className="py-3 pr-4 font-medium">{u.fullName}</td>
                  <td className="py-3 pr-4 font-mono text-xs">
                    {u.nic || u.nicMasked}
                  </td>
                  <td className="py-3 pr-4 text-xs">{u.role}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                        u.status
                      )}`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs ${
                          u.hasPassword
                            ? "text-slate-600"
                            : "rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-sans font-semibold text-amber-800"
                        }`}
                      >
                        {u.hasPassword ? "••••••••" : "Not set"}
                      </span>
                      {canAct && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => {
                            setError(null);
                            setSuccess(null);
                            setNewPassword("");
                            setConfirmPassword("");
                            setShowPw(false);
                            setPwTarget(u);
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {u.hasPassword ? "Change" : "Set"}
                        </Button>
                      )}
                    </div>
                  </td>
                  {canAct && (
                    <td className="py-3">
                      {isSelf ? (
                        <span className="text-xs text-[var(--text-muted)]">
                          Current account
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isSuspended ? (
                            <Button
                              size="sm"
                              variant="accent"
                              disabled={isBusy}
                              onClick={() => handleStatusToggle(u)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Activate
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleStatusToggle(u)}
                              className="border-amber-300 text-amber-800 hover:bg-amber-50"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Suspend
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isBusy}
                            onClick={() => handleDelete(u)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td
                  colSpan={canAct ? 9 : 8}
                  className="py-8 text-center text-[var(--text-muted)]"
                >
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Change / Set Password Modal */}
      {pwTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--brand-primary)]">
                  {pwTarget.hasPassword ? "Change Password" : "Set Password"}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {pwTarget.fullName} ({pwTarget.lmsId} · @{pwTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPwTarget(null)}
                className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold">
                  New Password *
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    minLength={4}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 pr-9 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Confirm Password *
                </label>
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              {pwTarget.status === "APPROVED_PENDING_SETUP" && (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  Setting a password will automatically activate this account so the user can log in immediately.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPwTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busyId === pwTarget.id}>
                  {busyId === pwTarget.id ? "Saving..." : "Save Password"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enlarged Profile Photo Preview */}
      {photoPreview && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPhotoPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-700 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
              <span className="truncate text-sm font-bold text-[var(--brand-primary)]">
                {photoPreview.name}
              </span>
              <button
                type="button"
                onClick={() => setPhotoPreview(null)}
                className="rounded-lg p-1 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-100 p-3 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview.url}
                alt={photoPreview.name}
                className="max-h-80 w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
