"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  X,
  PlayCircle,
  FileText,
  Clock,
  Upload,
  Pencil,
  Trash2,
  Video,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ModuleCourseItem {
  id: string;
  moduleId: string;
  title: string;
  titleSi?: string;
  description: string;
  descriptionSi?: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  meetingRecordings?: Array<{ title?: string; url: string }>;
  pdfFileId?: string;
  pdfFileName?: string;
  completionDays: number;
  createdAt?: string;
}

export function ModuleCoursesView({
  moduleId,
  courses,
  locale,
  isSuperAdmin,
}: {
  moduleId: string;
  courses: ModuleCourseItem[];
  locale: "en" | "si" | "ta";
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const isSi = locale === "si";

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ModuleCourseItem | null>(null);
  const [title, setTitle] = useState("");
  const [titleSi, setTitleSi] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionSi, setDescriptionSi] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [recordings, setRecordings] = useState<
    Array<{ title: string; url: string }>
  >([]);
  const [completionDays, setCompletionDays] = useState(7);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [existingPdfId, setExistingPdfId] = useState<string | undefined>(undefined);
  const [existingPdfName, setExistingPdfName] = useState<string | undefined>(undefined);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openAddModal() {
    setEditing(null);
    setTitle("");
    setTitleSi("");
    setDescription("");
    setDescriptionSi("");
    setYoutubeUrl("");
    setRecordings([]);
    setCompletionDays(7);
    setPdfFile(null);
    setExistingPdfId(undefined);
    setExistingPdfName(undefined);
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(course: ModuleCourseItem) {
    setEditing(course);
    setTitle(course.title);
    setTitleSi(course.titleSi ?? "");
    setDescription(course.description);
    setDescriptionSi(course.descriptionSi ?? "");
    setYoutubeUrl(course.youtubeUrl);
    setRecordings(
      (course.meetingRecordings ?? []).map((r) => ({
        title: r.title ?? "",
        url: r.url,
      }))
    );
    setCompletionDays(course.completionDays);
    setPdfFile(null);
    setExistingPdfId(course.pdfFileId);
    setExistingPdfName(course.pdfFileName);
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let pdfFileId = existingPdfId;
      let pdfFileName = existingPdfName;

      if (pdfFile) {
        const fd = new FormData();
        fd.append("file", pdfFile);
        const upRes = await fetch("/api/files/upload-material", {
          method: "POST",
          body: fd,
        });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setError(upData.error ?? "PDF upload failed.");
          return;
        }
        pdfFileId = upData.fileId;
        pdfFileName = pdfFile.name;
      }

      const url = editing
        ? `/api/training-modules/courses/${editing.id}`
        : `/api/training-modules/${moduleId}/courses`;
      const method = editing ? "PATCH" : "POST";

      const cleanedRecordings = recordings
        .map((r) => ({
          ...(r.title.trim() ? { title: r.title.trim() } : {}),
          url: r.url.trim(),
        }))
        .filter((r) => r.url.length > 0);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          ...(titleSi.trim() ? { titleSi: titleSi.trim() } : {}),
          description: description.trim(),
          ...(descriptionSi.trim() ? { descriptionSi: descriptionSi.trim() } : {}),
          youtubeUrl: youtubeUrl.trim(),
          meetingRecordings: cleanedRecordings,
          ...(pdfFileId ? { pdfFileId } : {}),
          ...(pdfFileName ? { pdfFileName } : {}),
          completionDays: Number(completionDays) || 7,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save course.");
        return;
      }

      setModalOpen(false);
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network error while saving course.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(course: ModuleCourseItem) {
    if (!window.confirm(`Delete course "${course.title}"? This cannot be undone.`)) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/training-modules/courses/${course.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete course.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while deleting course.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {isSi ? "පාඨමාලා" : "Courses"}{" "}
            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              {courses.length}
            </span>
          </h2>
        </div>

        {isSuperAdmin && (
          <Button onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            {isSi ? "පාඨමාලාවක් එක් කරන්න" : "Add Course"}
          </Button>
        )}
      </div>

      {error && !modalOpen && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-10 text-center">
          <Video
            className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-60"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            {isSi ? "තවම පාඨමාලා එක් කර නැත" : "No courses added in this module yet"}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {isSuperAdmin
              ? isSi
                ? 'YouTube video link එකක් සහ PDF එකක් සමඟ පාඨමාලාවක් එක් කිරීමට "Add Course" click කරන්න.'
                : 'Click "Add Course" to add a YouTube video lesson and PDF.'
              : isSi
                ? "පාඨමාලා එක් කළ පසු මෙහි දිස්වේ."
                : "Courses will appear here once added."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const displayTitle = isSi ? course.titleSi || course.title : course.title;
            const displayDesc = isSi
              ? course.descriptionSi || course.description
              : course.description;

            return (
              <article
                key={course.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs transition-all hover:border-[var(--brand-primary)]/40 hover:shadow-md"
              >
                <Link
                  href={`/${locale}/courses/${moduleId}/${course.id}`}
                  className="block flex-1 focus:outline-none"
                >
                  {/* Clickable YouTube Thumbnail */}
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${encodeURIComponent(course.youtubeVideoId)}/hqdefault.jpg`}
                      alt={displayTitle}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent transition-colors group-hover:bg-black/35" />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600/90 text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
                        <PlayCircle className="h-7 w-7" aria-hidden="true" />
                      </span>
                    </div>
                    <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {isSi ? "පාඨමාලාව විවෘත කරන්න" : "Open Course"}
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 border border-amber-200">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {isSi
                          ? `දින ${course.completionDays} කින් අවසන් කළ යුතුයි`
                          : `${course.completionDays} day${course.completionDays === 1 ? "" : "s"} to complete`}
                      </span>
                      {course.pdfFileId && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          PDF
                        </span>
                      )}
                      {(course.meetingRecordings?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 border border-indigo-200">
                          <Video className="h-3 w-3" aria-hidden="true" />
                          {course.meetingRecordings!.length > 1
                            ? isSi
                              ? `රෙකෝඩිං ${course.meetingRecordings!.length}`
                              : `${course.meetingRecordings!.length} Recordings`
                            : isSi
                              ? "රෙකෝඩිං"
                              : "Recording"}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      {displayTitle}
                    </h3>
                    <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-[var(--text-muted)]">
                      {displayDesc}
                    </p>
                  </div>
                </Link>

                {isSuperAdmin && (
                  <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-4 pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => openEditModal(course)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => handleDelete(course)}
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

      {/* Add / Edit Course Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-base font-bold text-[var(--brand-primary)]">
                {editing ? "Edit Course" : "Add Course"}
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
                  Course Title (English) *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. How to Handle Airport Pickup Calls"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Course Title (සිංහල — Optional)
                </label>
                <input
                  value={titleSi}
                  onChange={(e) => setTitleSi(e.target.value)}
                  placeholder="උදා: ගුවන්තොටුපළ ඇමතුම් හැසිරවීම"
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Description (English) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of this course..."
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Description (සිංහල — Optional)
                </label>
                <textarea
                  rows={2}
                  value={descriptionSi}
                  onChange={(e) => setDescriptionSi(e.target.value)}
                  placeholder="පාඨමාලාව පිළිබඳ කෙටි විස්තරය..."
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold">
                    YouTube Video Link *
                  </label>
                  <input
                    required
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold">
                    Days to Complete *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={completionDays}
                    onChange={(e) => setCompletionDays(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Multiple Meeting Recording Links */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Meeting Recordings (Google Drive / YouTube — Optional)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRecordings((prev) => [...prev, { title: "", url: "" }])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--brand-primary)]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-accent-soft)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Link
                  </button>
                </div>

                {recordings.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Click &ldquo;+ Add Link&rdquo; to attach one or more Google Drive or YouTube meeting recordings.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recordings.map((rec, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white p-2 sm:flex-row sm:items-center"
                      >
                        <input
                          value={rec.title}
                          onChange={(e) =>
                            setRecordings((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, title: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={`Recording #${idx + 1} title (optional)`}
                          className="w-full rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs sm:w-40"
                        />
                        <input
                          type="url"
                          required
                          value={rec.url}
                          onChange={(e) =>
                            setRecordings((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, url: e.target.value } : item
                              )
                            )
                          }
                          placeholder="https://drive.google.com/file/d/... or https://youtu.be/..."
                          className="flex-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecordings((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="self-end rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 sm:self-center cursor-pointer"
                          aria-label={`Remove recording ${idx + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* PDF Upload */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Related PDF (Optional)
                  </p>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer transition-opacity">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload PDF</span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg border border-dashed border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs text-[var(--text-muted)]">
                  <span className="truncate">
                    {pdfFile
                      ? pdfFile.name
                      : existingPdfName
                        ? `Current: ${existingPdfName}`
                        : "No PDF selected"}
                  </span>
                  {(pdfFile || existingPdfId) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPdfFile(null);
                        setExistingPdfId(undefined);
                        setExistingPdfName(undefined);
                      }}
                      className="ml-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Remove PDF"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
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
                      : "Add Course"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
