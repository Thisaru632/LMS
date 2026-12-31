"use client";

import { useState } from "react";
import { FileText, Video, ExternalLink, PlayCircle } from "lucide-react";
import { ReadOnlyPdfViewer } from "./readonly-pdf-viewer";

export interface CourseRecordingViewItem {
  title?: string;
  url: string;
  embedUrl: string | null;
}

export function CourseDetailTabs({
  locale,
  pdfFileId,
  pdfFileName,
  recordings,
}: {
  locale: "en" | "si" | "ta";
  pdfFileId?: string;
  pdfFileName?: string;
  recordings: CourseRecordingViewItem[];
}) {
  const isSi = locale === "si";
  const [activeTab, setActiveTab] = useState<"pdf" | "recordings">("pdf");
  const [selectedRecIdx, setSelectedRecIdx] = useState(0);

  const activeRec = recordings[selectedRecIdx] ?? recordings[0];

  return (
    <div className="space-y-4">
      {/* User-friendly Tab Bar */}
      <div
        role="tablist"
        aria-label="Course materials"
        className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-white p-1 shadow-xs sm:inline-flex sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "pdf"}
          onClick={() => setActiveTab("pdf")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4 ${
            activeTab === "pdf"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="truncate">
            <span className="sm:hidden">{isSi ? "PDF සටහන්" : "Study PDF"}</span>
            <span className="hidden sm:inline">
              {isSi ? "පාඨමාලා PDF සටහන්" : "Study Material (PDF)"}
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "recordings"}
          onClick={() => setActiveTab("recordings")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4 ${
            activeTab === "recordings"
              ? "bg-[var(--brand-primary)] text-white shadow-xs"
              : "text-[var(--text-muted)] hover:bg-slate-100 hover:text-[var(--text-primary)]"
          }`}
        >
          <Video className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="truncate">
            <span className="sm:hidden">{isSi ? "පටිගත කිරීම්" : "Recordings"}</span>
            <span className="hidden sm:inline">
              {isSi ? "රැස්වීම් පටිගත කිරීම්" : "Meeting Recordings"}
            </span>
          </span>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
              activeTab === "recordings"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {recordings.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Read-Only PDF */}
      {activeTab === "pdf" && (
        <>
          {pdfFileId ? (
            <ReadOnlyPdfViewer
              fileId={pdfFileId}
              fileName={pdfFileName}
              locale={locale}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-10 text-center">
              <FileText
                className="mx-auto h-7 w-7 text-[var(--text-muted)] opacity-50"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {isSi
                  ? "මෙම පාඨමාලාවට PDF ගොනුවක් අමුණා නැත."
                  : "No PDF study material attached to this course."}
              </p>
            </div>
          )}
        </>
      )}

      {/* Tab 2: Meeting Recordings */}
      {activeTab === "recordings" && (
        <>
          {recordings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-10 text-center">
              <Video
                className="mx-auto h-7 w-7 text-[var(--text-muted)] opacity-50"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {isSi
                  ? "මෙම පාඨමාලාවට රැස්වීම් පටිගත කිරීම් එක් කර නැත."
                  : "No meeting recordings added to this course yet."}
              </p>
            </div>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs space-y-4">
              {/* Recording selector pills when multiple recordings exist */}
              {recordings.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                  {recordings.map((rec, idx) => {
                    const label =
                      rec.title ||
                      (isSi
                        ? `පටිගත කිරීම #${idx + 1}`
                        : `Recording #${idx + 1}`);
                    const selected = idx === selectedRecIdx;
                    return (
                      <button
                        key={`${rec.url}-${idx}`}
                        type="button"
                        onClick={() => setSelectedRecIdx(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--brand-primary)] bg-[var(--brand-accent-soft)] text-[var(--brand-primary)]"
                            : "border-[var(--border-subtle)] bg-white text-[var(--text-muted)] hover:bg-slate-50 hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeRec && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">
                      {activeRec.title ||
                        (isSi
                          ? `රැස්වීම් පටිගත කිරීම #${selectedRecIdx + 1}`
                          : `Meeting Recording #${selectedRecIdx + 1}`)}
                    </h2>
                    <a
                      href={activeRec.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-slate-100"
                    >
                      <span>
                        {isSi ? "වෙනම ටැබ් එකකින් බලන්න" : "Open Recording"}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  {activeRec.embedUrl ? (
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                      <iframe
                        key={activeRec.embedUrl}
                        src={activeRec.embedUrl}
                        title={activeRec.title || "Meeting Recording"}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-slate-50 p-6 text-center text-xs text-[var(--text-muted)]">
                      {isSi
                        ? 'මෙම පටිගත කිරීම නැරඹීමට ඉහත "වෙනම ටැබ් එකකින් බලන්න" බොත්තම ඔබන්න.'
                        : 'Click "Open Recording" above to watch this recording.'}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
