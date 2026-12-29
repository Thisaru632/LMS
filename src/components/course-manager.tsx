"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, UploadCloud, Archive, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AddCourseButton() {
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
  const [mcqPassMarkPct, setMcqPassMarkPct] = useState(70);
  const [mcqTimeLimitMinutes, setMcqTimeLimitMinutes] = useState(30);
  const [mcqMaxAttempts, setMcqMaxAttempts] = useState(3);
  const [videoTitleEn, setVideoTitleEn] = useState("");
  const [youtubeVideoId, setYoutubeVideoId] = useState("");
  const [videoDurationSec, setVideoDurationSec] = useState(300);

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
      const parsedYtId = extractYouTubeId(youtubeVideoId);
      const modules =
        videoTitleEn.trim() && parsedYtId
          ? [
              {
                id: "mod-1",
                order: 1,
                title: { en: "Module 1" },
                lessons: [
                  {
                    id: "les-1",
                    order: 1,
                    type: "youtube" as const,
                    title: { en: videoTitleEn.trim() },
                    requiredForCompletion: true,
                    youtubeVideoId: parsedYtId,
                    durationSec: Number(videoDurationSec) || 300,
                  },
                ],
              },
            ]
          : [];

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
          prerequisites: [],
          approvedLocales: ["en"],
          isTestPlaceholder: false,
          gatesConfig: {
            minVideoCoveragePct: 90,
            mcqRequired: true,
            mcqPassMarkPct: Number(mcqPassMarkPct),
            mcqTimeLimitMinutes: Number(mcqTimeLimitMinutes),
            mcqMaxAttempts: Number(mcqMaxAttempts),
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
      router.refresh();
    } catch {
      setError("Network error while creating course.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Add New Course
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

              <div>
                <label className="block text-xs font-semibold">MCQ Pass Mark (%)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={mcqPassMarkPct}
                  onChange={(e) => setMcqPassMarkPct(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold">Exam Mins</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={mcqTimeLimitMinutes}
                    onChange={(e) => setMcqTimeLimitMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Max Attempts</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={mcqMaxAttempts}
                    onChange={(e) => setMcqMaxAttempts(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 rounded-xl bg-slate-50 p-3 border border-[var(--border-subtle)]">
                <p className="text-xs font-bold text-[var(--brand-primary)]">
                  Optional First YouTube Video Lesson
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    placeholder="Lesson title"
                    value={videoTitleEn}
                    onChange={(e) => setVideoTitleEn(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="YouTube Video ID (e.g. dQw4w9WgXcQ)"
                    value={youtubeVideoId}
                    onChange={(e) => setYoutubeVideoId(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={10}
                    placeholder="Duration (sec)"
                    value={videoDurationSec}
                    onChange={(e) => setVideoDurationSec(Number(e.target.value))}
                    className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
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

export function CourseLifecycleButtons({
  courseId,
  status,
}: {
  courseId: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function trigger(action: "publish" | "archive") {
    setBusy(true);
    try {
      await fetch(`/api/courses/${courseId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex items-center gap-2">
      {status !== "PUBLISHED" && (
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
      {status !== "ARCHIVED" && (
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
    </div>
  );
}
