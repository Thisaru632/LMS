"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, UploadCloud, Archive, X, Pencil, Trash2, Upload, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface LevelOption {
  code: string;
  name: { en: string; si?: string; ta?: string };
}

export function AddCourseButton({
  levels,
  activeSection = "videos",
}: {
  levels: LevelOption[];
  activeSection?: "videos" | "documents" | "call_records";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleSi, setTitleSi] = useState("");
  const [titleTa, setTitleTa] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descSi, setDescSi] = useState("");
  const [targetAudience, setTargetAudience] = useState<
    "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL"
  >("CALL_CENTER");
  const [targetLevelCode, setTargetLevelCode] = useState("ALL");
  const [completionDays, setCompletionDays] = useState(14);
  const [materialKind, setMaterialKind] = useState<
    "youtube" | "pdf" | "doc" | "image" | "audio"
  >(
    activeSection === "call_records"
      ? "audio"
      : activeSection === "documents"
        ? "pdf"
        : "youtube"
  );
  const [videoTitleEn, setVideoTitleEn] = useState("");
  const [youtubeVideoId, setYoutubeVideoId] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);

  function openModal() {
    setError(null);
    setDocFile(null);
    setMaterialKind(
      activeSection === "call_records"
        ? "audio"
        : activeSection === "documents"
          ? "pdf"
          : "youtube"
    );
    setOpen(true);
  }

  function extractYouTubeId(raw: string): string {
    const trimmed = raw.trim();
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/
    );
    return match ? match[1] : trimmed;
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let modules: Array<{
        id: string;
        order: number;
        title: { en: string };
        lessons: Array<{
          id: string;
          order: number;
          type: "youtube" | "pdf" | "doc" | "image" | "audio";
          title: { en: string };
          requiredForCompletion: boolean;
          youtubeVideoId?: string;
          durationSec?: number;
        }>;
      }> = [];

      if (materialKind === "youtube") {
        const parsedYtId = extractYouTubeId(youtubeVideoId);
        if (videoTitleEn.trim() && parsedYtId) {
          modules = [
            {
              id: "mod-1",
              order: 1,
              title: { en: "Module 1" },
              lessons: [
                {
                  id: "les-1",
                  order: 1,
                  type: "youtube",
                  title: { en: videoTitleEn.trim() },
                  requiredForCompletion: true,
                  youtubeVideoId: parsedYtId,
                },
              ],
            },
          ];
        }
      } else if (videoTitleEn.trim() || docFile) {
        if (docFile) {
          const fd = new FormData();
          fd.append("file", docFile);
          const upRes = await fetch("/api/files/upload-material", {
            method: "POST",
            body: fd,
          });
          if (!upRes.ok) {
            const upErr = await upRes.json();
            setError(upErr.error ?? "File upload failed.");
            return;
          }
        }
        const fallbackTitle =
          videoTitleEn.trim() ||
          docFile?.name.replace(/\.[^.]+$/, "") ||
          titleEn.trim();
        modules = [
          {
            id: "mod-1",
            order: 1,
            title: { en: materialKind === "audio" ? "Call Records" : "Documents" },
            lessons: [
              {
                id: "les-1",
                order: 1,
                type: materialKind,
                title: { en: fallbackTitle },
                requiredForCompletion: true,
              },
            ],
          },
        ];
      }

      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: {
            en: titleEn.trim(),
            ...(titleSi.trim() ? { si: titleSi.trim() } : {}),
            ...(titleTa.trim() ? { ta: titleTa.trim() } : {}),
          },
          description: {
            en: descEn.trim(),
            ...(descSi.trim() ? { si: descSi.trim() } : {}),
          },
          targetAudience,
          targetLevelCode,
          completionDays: Number(completionDays) || 14,
          prerequisites: [],
          approvedLocales: ["en"],
          isTestPlaceholder: false,
          gatesConfig: {
            minVideoCoveragePct: 90,
            mcqRequired: true,
            mcqPassMarkPct: 70,
            mcqTimeLimitMinutes: 30,
            mcqMaxAttempts: 3,
            practicalRequired: true,
            supervisorApprovalRequired: true,
          },
          modules,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = Array.isArray(data.issues)
          ? data.issues
              .map((i: { path?: string; message?: string }) =>
                i.path ? `${i.path}: ${i.message}` : i.message
              )
              .join(" | ")
          : null;
        setError(detail ? `${data.error} (${detail})` : data.error ?? "Failed to create course.");
        return;
      }

      setOpen(false);
      setCode("");
      setTitleEn("");
      setTitleSi("");
      setTitleTa("");
      setDescEn("");
      setDescSi("");
      setVideoTitleEn("");
      setYoutubeVideoId("");
      setDocFile(null);
      router.refresh();
    } catch {
      setError("Network error while creating course.");
    } finally {
      setLoading(false);
    }
  }

  const addBtnLabel =
    activeSection === "call_records"
      ? "Add Call Record"
      : activeSection === "documents"
        ? "Add Document"
        : "Add New Course";

  return (
    <>
      <Button onClick={openModal}>
        <Plus className="h-4 w-4" />
        {addBtnLabel}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-lg font-bold text-[var(--brand-primary)]">
                Create New Course (Draft)
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={onCreate} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Course Code *</label>
                <input
                  required
                  placeholder="e.g. CC-101"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Target Group *</label>
                <select
                  value={targetAudience}
                  onChange={(e) =>
                    setTargetAudience(
                      e.target.value as "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL"
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                >
                  <option value="CALL_CENTER">Call Center</option>
                  <option value="PARTNER_PROGRAMME">Partner Programme</option>
                  <option value="ALL">All Groups</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold">Employee Level *</label>
                <select
                  value={targetLevelCode}
                  onChange={(e) => setTargetLevelCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">All Levels</option>
                  {levels.map((lvl) => (
                    <option key={lvl.code} value={lvl.code}>
                      {lvl.name.en} ({lvl.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold">Days to Complete *</label>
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Course Title (English) *</label>
                <input
                  required
                  placeholder="e.g. Call Center Customer Handling Basics"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Title (Sinhala — Optional)</label>
                <input
                  placeholder="සිංහල පාඨමාලා නම"
                  value={titleSi}
                  onChange={(e) => setTitleSi(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Title (Tamil — Optional)</label>
                <input
                  placeholder="தமிழ் பாடநெறி பெயர்"
                  value={titleTa}
                  onChange={(e) => setTitleTa(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Description (English) *</label>
                <textarea
                  required
                  rows={2}
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Description (Sinhala — Optional)</label>
                <textarea
                  rows={2}
                  value={descSi}
                  onChange={(e) => setDescSi(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 rounded-xl bg-slate-50 p-3 border border-[var(--border-subtle)] space-y-2.5">
                {activeSection === "call_records" ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
                        <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                        Call Record Audio (MP3)
                      </p>
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer transition-opacity">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload MP3</span>
                        <input
                          type="file"
                          accept=".mp3,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.wav,.m4a,.ogg"
                          onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 items-center">
                      <input
                        placeholder="Call record title (e.g. Airport Booking Call #1)"
                        value={videoTitleEn}
                        onChange={(e) => setVideoTitleEn(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center justify-between rounded-lg border border-dashed border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs text-[var(--text-muted)]">
                        <span className="truncate">
                          {docFile ? docFile.name : "No MP3 selected yet (.mp3, .wav, .m4a)"}
                        </span>
                        {docFile && (
                          <button
                            type="button"
                            onClick={() => setDocFile(null)}
                            className="ml-2 text-slate-400 hover:text-red-600 cursor-pointer"
                            aria-label="Remove file"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--brand-primary)]">
                        Course Material (Video, Document, or Call Record)
                      </p>
                      <select
                        value={materialKind}
                        onChange={(e) => {
                          setMaterialKind(
                            e.target.value as "youtube" | "pdf" | "doc" | "image" | "audio"
                          );
                          setDocFile(null);
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="youtube">Video (YouTube)</option>
                        <option value="pdf">Document (PDF)</option>
                        <option value="doc">Document (Word .docx)</option>
                        <option value="image">Document (Image)</option>
                        <option value="audio">Call Record (MP3 Audio)</option>
                      </select>
                    </div>

                    {materialKind === "youtube" ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          placeholder="Video lesson title"
                          value={videoTitleEn}
                          onChange={(e) => setVideoTitleEn(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          placeholder="YouTube URL or Video ID"
                          value={youtubeVideoId}
                          onChange={(e) => setYoutubeVideoId(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 items-center">
                        <input
                          placeholder={
                            materialKind === "audio"
                              ? "Call record title (e.g. Airport Booking Call #1)"
                              : "Document lesson title (e.g. Booking SOP Guide)"
                          }
                          value={videoTitleEn}
                          onChange={(e) => setVideoTitleEn(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                        />
                        <div className="flex items-center gap-2">
                          <label className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer transition-opacity">
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {materialKind === "audio" ? "Upload MP3" : "Upload File"}
                            </span>
                            <input
                              type="file"
                              accept={
                                materialKind === "audio"
                                  ? ".mp3,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.wav,.m4a,.ogg"
                                  : ".pdf,.docx,image/jpeg,image/png,image/webp"
                              }
                              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                              className="sr-only"
                            />
                          </label>
                          <span className="truncate text-xs text-[var(--text-muted)]">
                            {docFile ? docFile.name : "No file selected"}
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : "Create Draft Course"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export interface EditableCourseItem {
  id: string;
  code: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  title: { en: string; si?: string; ta?: string };
  description: { en: string; si?: string; ta?: string };
  targetAudience?: "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL";
  targetLevelCode?: string;
  completionDays?: number;
  gatesConfig: {
    minVideoCoveragePct: number;
    mcqPassMarkPct: number;
    mcqTimeLimitMinutes?: number;
    mcqMaxAttempts?: number;
  };
  modules?: Array<{
    id: string;
    order: number;
    title: { en: string; si?: string; ta?: string };
    lessons: Array<{
      id: string;
      order: number;
      type: "youtube" | "pdf" | "doc" | "image" | "audio" | "text";
      title: { en: string; si?: string; ta?: string };
      requiredForCompletion: boolean;
      youtubeVideoId?: string;
      durationSec?: number;
    }>;
  }>;
}

export function CourseLifecycleButtons({
  course,
  isSuperAdmin,
  levels,
}: {
  course: EditableCourseItem;
  isSuperAdmin: boolean;
  levels: LevelOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firstLesson = course.modules?.[0]?.lessons?.[0];
  const lessonType =
    firstLesson?.type && firstLesson.type !== "text"
      ? firstLesson.type
      : "youtube";
  const [titleEn, setTitleEn] = useState(course.title.en);
  const [titleSi, setTitleSi] = useState(course.title.si ?? "");
  const [titleTa, setTitleTa] = useState(course.title.ta ?? "");
  const [descEn, setDescEn] = useState(course.description.en);
  const [descSi, setDescSi] = useState(course.description.si ?? "");
  const [targetAudience, setTargetAudience] = useState<
    "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL"
  >(course.targetAudience ?? "CALL_CENTER");
  const [targetLevelCode, setTargetLevelCode] = useState(
    course.targetLevelCode ?? "ALL"
  );
  const [completionDays, setCompletionDays] = useState(
    course.completionDays ?? 14
  );
  const [videoTitleEn, setVideoTitleEn] = useState(firstLesson?.title.en ?? "");
  const [youtubeVideoId, setYoutubeVideoId] = useState(
    firstLesson?.youtubeVideoId ?? ""
  );
  const [editFile, setEditFile] = useState<File | null>(null);

  function extractYouTubeId(raw: string): string {
    const trimmed = raw.trim();
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/
    );
    return match ? match[1] : trimmed;
  }

  async function trigger(action: "publish" | "archive") {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${course.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Action failed.");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        `Permanently delete course "${course.code} — ${course.title.en}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${course.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Delete failed.");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let modules: Array<{
        id: string;
        order: number;
        title: { en: string; si?: string; ta?: string };
        lessons: Array<{
          id: string;
          order: number;
          type: "youtube" | "pdf" | "doc" | "image" | "audio";
          title: { en: string };
          requiredForCompletion: boolean;
          youtubeVideoId?: string;
        }>;
      }> = [];

      if (lessonType === "youtube") {
        const parsedYtId = extractYouTubeId(youtubeVideoId);
        if (videoTitleEn.trim() && parsedYtId) {
          modules = [
            {
              id: course.modules?.[0]?.id ?? "mod-1",
              order: 1,
              title: course.modules?.[0]?.title ?? { en: "Module 1" },
              lessons: [
                {
                  id: firstLesson?.id ?? "les-1",
                  order: 1,
                  type: "youtube",
                  title: { en: videoTitleEn.trim() },
                  requiredForCompletion: true,
                  youtubeVideoId: parsedYtId,
                },
              ],
            },
          ];
        }
      } else {
        if (editFile) {
          const fd = new FormData();
          fd.append("file", editFile);
          const upRes = await fetch("/api/files/upload-material", {
            method: "POST",
            body: fd,
          });
          if (!upRes.ok) {
            const upErr = await upRes.json();
            setError(upErr.error ?? "File upload failed.");
            return;
          }
        }
        const fallbackTitle =
          videoTitleEn.trim() ||
          editFile?.name.replace(/\.[^.]+$/, "") ||
          titleEn.trim();
        modules = [
          {
            id: course.modules?.[0]?.id ?? "mod-1",
            order: 1,
            title: course.modules?.[0]?.title ?? {
              en: lessonType === "audio" ? "Call Records" : "Documents",
            },
            lessons: [
              {
                id: firstLesson?.id ?? "les-1",
                order: 1,
                type: lessonType,
                title: { en: fallbackTitle },
                requiredForCompletion: true,
              },
            ],
          },
        ];
      }

      const res = await fetch(`/api/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: {
            en: titleEn.trim(),
            ...(titleSi.trim() ? { si: titleSi.trim() } : {}),
            ...(titleTa.trim() ? { ta: titleTa.trim() } : {}),
          },
          description: {
            en: descEn.trim(),
            ...(descSi.trim() ? { si: descSi.trim() } : {}),
          },
          targetAudience,
          targetLevelCode,
          completionDays: Number(completionDays) || 14,
          gatesConfig: {
            minVideoCoveragePct: 90,
            mcqRequired: true,
            mcqPassMarkPct: 70,
            mcqTimeLimitMinutes: 30,
            mcqMaxAttempts: 3,
            practicalRequired: true,
            supervisorApprovalRequired: true,
          },
          modules,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update course.");
        return;
      }
      setEditOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {error && (
        <div
          role="alert"
          className="mb-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setError(null);
            setEditOpen(true);
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>

        {course.status !== "PUBLISHED" && (
          <Button
            size="sm"
            variant="accent"
            disabled={busy}
            onClick={() => trigger("publish")}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Publish
          </Button>
        )}

        {course.status !== "ARCHIVED" && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => trigger("archive")}
          >
            <Archive className="h-3.5 w-3.5" />
            Archive
          </Button>
        )}

        {isSuperAdmin && (
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={handleDelete}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        )}
      </div>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-lg font-bold text-[var(--brand-primary)]">
                Edit Course — {course.code}
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <form
              onSubmit={handleSaveEdit}
              className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <div>
                <label className="block text-xs font-semibold">Target Group *</label>
                <select
                  value={targetAudience}
                  onChange={(e) =>
                    setTargetAudience(
                      e.target.value as "CALL_CENTER" | "PARTNER_PROGRAMME" | "ALL"
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                >
                  <option value="CALL_CENTER">Call Center</option>
                  <option value="PARTNER_PROGRAMME">Partner Programme</option>
                  <option value="ALL">All Groups</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold">Employee Level *</label>
                <select
                  value={targetLevelCode}
                  onChange={(e) => setTargetLevelCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">All Levels</option>
                  {levels.map((lvl) => (
                    <option key={lvl.code} value={lvl.code}>
                      {lvl.name.en} ({lvl.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Days to Complete *</label>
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Title (English) *</label>
                <input
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Title (Sinhala)</label>
                <input
                  value={titleSi}
                  onChange={(e) => setTitleSi(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Title (Tamil)</label>
                <input
                  value={titleTa}
                  onChange={(e) => setTitleTa(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Description (English) *</label>
                <textarea
                  required
                  rows={2}
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold">Description (Sinhala)</label>
                <textarea
                  rows={2}
                  value={descSi}
                  onChange={(e) => setDescSi(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 rounded-xl bg-slate-50 p-3 border border-[var(--border-subtle)]">
                {lessonType === "youtube" ? (
                  <>
                    <p className="text-xs font-bold text-[var(--brand-primary)]">
                      First YouTube Video Lesson (Optional)
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        placeholder="Lesson title"
                        value={videoTitleEn}
                        onChange={(e) => setVideoTitleEn(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        placeholder="YouTube URL or Video ID"
                        value={youtubeVideoId}
                        onChange={(e) => setYoutubeVideoId(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--brand-primary)]">
                        {lessonType === "audio"
                          ? "Call Record Audio (MP3)"
                          : "Document Material"}
                      </p>
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer transition-opacity">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {lessonType === "audio" ? "Upload MP3" : "Upload File"}
                        </span>
                        <input
                          type="file"
                          accept={
                            lessonType === "audio"
                              ? ".mp3,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.wav,.m4a,.ogg"
                              : ".pdf,.docx,image/jpeg,image/png,image/webp"
                          }
                          onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 items-center">
                      <input
                        placeholder={
                          lessonType === "audio" ? "Call record title" : "Document title"
                        }
                        value={videoTitleEn}
                        onChange={(e) => setVideoTitleEn(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <span className="truncate text-xs text-[var(--text-muted)]">
                        {editFile
                          ? `New file: ${editFile.name}`
                          : "Keep existing file or click button to replace"}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
