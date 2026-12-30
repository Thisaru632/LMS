"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AddEmployeeLevelForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameSi, setNameSi] = useState("");
  const [sortOrder, setSortOrder] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/organization/employeeLevels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase().replace(/\s+/g, "_"),
          name: {
            en: nameEn.trim(),
            ...(nameSi.trim() ? { si: nameSi.trim() } : {}),
          },
          sortOrder: Number(sortOrder) || 0,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add level.");
        return;
      }
      setCode("");
      setNameEn("");
      setNameSi("");
      setSortOrder((prev) => prev + 1);
      router.refresh();
    } catch {
      setError("Network error while adding level.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4">
      <p className="text-xs font-bold text-[var(--brand-primary)]">
        Add New Employee Level (e.g. Level 1, Level 2, Level 3, Senior)
      </p>
      {error && (
        <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input
          required
          placeholder="Code (e.g. LEVEL_3)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs uppercase"
        />
        <input
          required
          placeholder="Name (English)"
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs"
        />
        <input
          placeholder="Name (Sinhala)"
          value={nameSi}
          onChange={(e) => setNameSi(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-xs"
        />
        <Button type="submit" size="sm" disabled={busy}>
          <Plus className="h-3.5 w-3.5" />
          {busy ? "Adding..." : "Add Level"}
        </Button>
      </div>
    </form>
  );
}
