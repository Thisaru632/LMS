"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X, BookOpen, Pencil, Trash2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface TrainingModuleItem {
  id: string;
  moduleNumber: string;
  name: string;
  nameSi?: string;
  description: string;
  descriptionSi?: string;
  createdAt?: string;
}

export function TrainingModulesView({
  modules,
  locale,
  isSuperAdmin,
  preview,
}: {
  modules: TrainingModuleItem[];
  locale: "en" | "si" | "ta";
  isSuperAdmin: boolean;
  preview: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TrainingModuleItem | null>(null);
  const [moduleNumber, setModuleNumber] = useState("");
  const [name, setName] = useState("");
  const [nameSi, setNameSi] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionSi, setDescriptionSi] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = isSuperAdmin && !preview;
  const isSi = locale === "si";

  function openAddModal() {
    setEditing(null);
    setModuleNumber("");
    setName("");
    setNameSi("");
    setDescription("");
    setDescriptionSi("");
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(mod: TrainingModuleItem) {
    setEditing(mod);
    setModuleNumber(mod.moduleNumber);
    setName(mod.name);
    setNameSi(mod.nameSi ?? "");
    setDescription(mod.description);
    setDescriptionSi(mod.descriptionSi ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const url = editing
        ? `/api/training-modules/${editing.id}`
        : "/api/training-modules";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleNumber: moduleNumber.trim(),
          name: name.trim(),
          ...(nameSi.trim() ? { nameSi: nameSi.trim() } : {}),
          description: description.trim(),
          ...(descriptionSi.trim() ? { descriptionSi: descriptionSi.trim() } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save module.");
        return;
      }

      setModalOpen(false);
      setEditing(null);
      setModuleNumber("");
      setName("");
      setNameSi("");
      setDescription("");
      setDescriptionSi("");
      router.refresh();
    } catch {
      setError("Network error while saving module.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(mod: TrainingModuleItem) {
    if (
      !window.confirm(
        `Delete Module ${mod.moduleNumber} — "${mod.name}"? This cannot be undone.`
      )
    ) {
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/training-modules/${mod.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete module.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while deleting module.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            {isSi ? "පාඨමාලා මොඩියුල" : "Course Modules"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {isSi
              ? `මොඩියුල ${modules.length} ක් ඇත`
              : `${modules.length} module(s) available`}
          </p>
        </div>

        {canManage && (
          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Module
          </Button>
        )}
      </div>

      {error && !modalOpen && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {modules.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-12 text-center">
          <BookOpen
            className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-60"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No modules added yet
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {canManage
              ? 'Click "Add Module" to create your first training module.'
              : "Training modules will appear here once published."}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const displayName = isSi ? (mod.nameSi || mod.name) : mod.name;
            const displayDesc = isSi
              ? (mod.descriptionSi || mod.description)
              : mod.description;

            return (
              <article
                key={mod.id}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs transition-all hover:border-[var(--brand-primary)]/40 hover:shadow-md"
              >
                <Link
                  href={`/${locale}/courses/${mod.id}`}
                  className="block flex-1 focus:outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--brand-primary)]">
                      {isSi ? `මොඩියුලය ${mod.moduleNumber}` : `Module ${mod.moduleNumber}`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100">
                      {isSi ? "විවෘත කරන්න" : "Open"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {displayName}
                  </h2>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-[var(--text-muted)]">
                    {displayDesc}
                  </p>
                </Link>

                {canManage && (
                  <div className="mt-4 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => openEditModal(mod)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => handleDelete(mod)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Module Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-base font-bold text-[var(--brand-primary)]">
                {editing ? "Edit Module" : "Add Module"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold">
                  Module Number *
                </label>
                <input
                  required
                  value={moduleNumber}
                  onChange={(e) => setModuleNumber(e.target.value)}
                  placeholder="e.g. 01"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Module Name (English) *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Customer Handling Basics"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Module Name (සිංහල — Optional)
                </label>
                <input
                  value={nameSi}
                  onChange={(e) => setNameSi(e.target.value)}
                  placeholder="උදා: පාරිභෝගික සේවා මූලික කරුණු"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Module Description (English) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description about this module..."
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Module Description (සිංහල — Optional)
                </label>
                <textarea
                  rows={2}
                  value={descriptionSi}
                  onChange={(e) => setDescriptionSi(e.target.value)}
                  placeholder="මෙම මොඩියුලය පිළිබඳ කෙටි විස්තරය..."
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Saving..."
                    : editing
                      ? "Save Changes"
                      : "Add Module"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
