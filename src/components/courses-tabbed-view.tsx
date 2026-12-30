"use client";

import { useState } from "react";
import { FileText, Filter, Headphones, PlayCircle, Video, X } from "lucide-react";
import {
  AddCourseButton,
  CourseLifecycleButtons,
  type EditableCourseItem,
  type LevelOption,
} from "./course-manager";

export function CoursesTabbedView({
  pageTitle,
  courses,
  locale,
  canManage,
  isSuperAdmin,
  preview,
  levels,
  emptyLabel,
}: {
  pageTitle: string;
  courses: EditableCourseItem[];
  locale: "en" | "si" | "ta";
  canManage: boolean;
  isSuperAdmin: boolean;
  preview: boolean;
  levels: LevelOption[];
  emptyLabel: string;
}) {
  const [activeTab, setActiveTab] = useState<"videos" | "documents" | "call_records">("videos");
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");
  const [playingVideo, setPlayingVideo] = useState<{
    ytId: string;
    title: string;
    code: string;
  } | null>(null);

  const levelFilteredCourses =
    selectedLevel === "ALL"
      ? courses
      : courses.filter((c) => c.targetLevelCode === selectedLevel);

  const videoCourses = levelFilteredCourses.filter((c) => {
    const lessons = c.modules?.flatMap((m) => m.lessons) ?? [];
    if (lessons.length === 0) return true; // Keep empty draft shells visible in Videos tab
    return lessons.some((l) => l.type === "youtube");
  });

  const documentCourses = levelFilteredCourses.filter((c) => {
    const lessons = c.modules?.flatMap((m) => m.lessons) ?? [];
    return lessons.some((l) => l.type === "pdf" || l.type === "doc" || l.type === "image");
  });

  const callRecordCourses = levelFilteredCourses.filter((c) => {
    const lessons = c.modules?.flatMap((m) => m.lessons) ?? [];
    return lessons.some((l) => l.type === "audio");
  });

  const visibleCourses =
    activeTab === "videos"
      ? videoCourses
      : activeTab === "documents"
        ? documentCourses
        : callRecordCourses;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[var(--brand-primary)]">
          {pageTitle}
        </h1>
        {canManage && (
          <AddCourseButton levels={levels} activeSection={activeTab} />
        )}
      </div>

      <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
      {/* Videos / Documents / Call Records Tab Switcher */}
      <div
        role="tablist"
        aria-label="Course material type"
        className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-white p-1 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "videos"}
          onClick={() => setActiveTab("videos")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "videos"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <Video className="h-4 w-4" aria-hidden="true" />
          <span>Videos</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "videos"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {videoCourses.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "documents"}
          onClick={() => setActiveTab("documents")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "documents"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Documents</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "documents"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {documentCourses.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "call_records"}
          onClick={() => setActiveTab("call_records")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "call_records"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <Headphones className="h-4 w-4" aria-hidden="true" />
          <span>Call Records</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "call_records"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {callRecordCourses.length}
          </span>
        </button>
      </div>

      {/* Level-wise Filter */}
      <div
        role="group"
        aria-label="Filter courses by level"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white p-1 shadow-xs"
      >
        <span className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-[var(--text-muted)]">
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          Level:
        </span>
        <button
          type="button"
          onClick={() => setSelectedLevel("ALL")}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            selectedLevel === "ALL"
              ? "bg-[var(--brand-accent)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          All Levels
        </button>
        {levels.map((lvl) => {
          const active = selectedLevel === lvl.code;
          const label = lvl.name[locale] ?? lvl.name.en;
          return (
            <button
              key={lvl.code}
              type="button"
              onClick={() => setSelectedLevel(lvl.code)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--brand-accent)] text-white shadow-xs"
                  : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      </div>

      {visibleCourses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-10 text-center text-sm text-[var(--text-muted)]">
          {activeTab === "videos"
            ? emptyLabel
            : activeTab === "documents"
              ? "No document courses (PDF / Word / Image) added yet."
              : "No call record audio lessons (MP3 / WAV / M4A) added yet."}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course) => {
            const localizedTitle = course.title[locale] ?? course.title.en;
            const localizedDesc = course.description[locale] ?? course.description.en;
            const missingTranslation = !course.title[locale];
            const firstYtLesson = course.modules
              ?.flatMap((m) => m.lessons)
              .find((l) => l.type === "youtube" && l.youtubeVideoId);
            const ytId = firstYtLesson?.youtubeVideoId;

            return (
              <article
                key={course.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs"
              >
                <div>
                  {ytId && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlayingVideo({
                          ytId,
                          title: localizedTitle,
                          code: course.code,
                        })
                      }
                      aria-label={`Play ${localizedTitle}`}
                      className="group relative block aspect-video w-full overflow-hidden bg-slate-900 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`}
                        alt={localizedTitle}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent transition-colors group-hover:bg-black/35" />
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600/90 text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
                          <PlayCircle className="h-7 w-7" aria-hidden="true" />
                        </span>
                      </div>
                      <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <PlayCircle className="h-3 w-3" aria-hidden="true" />
                        Play Video
                      </span>
                    </button>
                  )}

                  <div className="p-4 pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[var(--brand-primary)]">
                          {course.code}
                        </span>
                        {course.targetLevelCode && (
                          <span className="rounded-full bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-primary)]">
                            {course.targetLevelCode}
                          </span>
                        )}
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                        {course.status}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-bold text-[var(--text-primary)]">
                      {localizedTitle}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      {localizedDesc}
                    </p>
                    {missingTranslation && (
                      <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
                        Translation pending company approval — showing English.
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)] flex items-center justify-between">
                    <span>Due: {course.completionDays ?? 14} days</span>
                  </div>
                  {canManage && !preview && (
                    <CourseLifecycleButtons
                      course={course}
                      isSuperAdmin={isSuperAdmin}
                      levels={levels}
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>

      {playingVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={playingVideo.title}
          onClick={() => setPlayingVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 text-white">
              <div className="min-w-0">
                <span className="mr-2 rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                  {playingVideo.code}
                </span>
                <span className="truncate text-sm font-semibold">
                  {playingVideo.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close video"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${encodeURIComponent(playingVideo.ytId)}?autoplay=1&rel=0`}
                title={playingVideo.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
