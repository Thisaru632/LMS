"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, ZoomIn, ZoomOut, Loader2, Lock } from "lucide-react";

export function ReadOnlyPdfViewer({
  fileId,
  fileName,
  locale,
}: {
  fileId: string;
  fileName?: string;
  locale: "en" | "si" | "ta";
}) {
  const isSi = locale === "si";
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);

  // 1. Fetch the private PDF bytes once
  useEffect(() => {
    let cancelled = false;
    async function loadBytes() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`Could not load PDF (${res.status})`);
        }
        const buf = await res.arrayBuffer();
        if (!cancelled) {
          setPdfBuffer(buf);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load course PDF."
          );
          setLoading(false);
        }
      }
    }
    loadBytes();
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  // 2. Render every PDF page into read-only canvas elements
  useEffect(() => {
    if (!pdfBuffer) return;
    let cancelled = false;

    async function renderPages() {
      setLoading(true);
      setError(null);
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        // Pass a fresh copy of the buffer since pdf.js transfers it to the worker
        const copy = pdfBuffer!.slice(0);
        const loadingTask = pdfjsLib.getDocument({ data: copy });
        const pdf = await loadingTask.promise;

        if (cancelled) return;
        setNumPages(pdf.numPages);

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = "";

        const availableWidth = Math.max(
          260,
          (container.clientWidth || container.parentElement?.clientWidth || 680) - 24
        );
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = Math.min(1.6, availableWidth / baseViewport.width);
          const effectiveScale = fitScale * zoom;
          const viewport = page.getViewport({ scale: effectiveScale });

          const wrapper = document.createElement("div");
          wrapper.className =
            "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs";

          const pageHeader = document.createElement("div");
          pageHeader.className =
            "border-b border-slate-100 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-500";
          pageHeader.textContent = isSi
            ? `පිටුව ${pageNum} / ${pdf.numPages}`
            : `Page ${pageNum} of ${pdf.numPages}`;

          const canvasWrap = document.createElement("div");
          canvasWrap.className = "bg-white p-2 overflow-x-auto";

          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = "block";
          canvas.style.margin = zoom <= 1 ? "0 auto" : "0";

          ctx.scale(dpr, dpr);

          await page.render({
            canvasContext: ctx,
            viewport,
            canvas,
          }).promise;

          canvasWrap.appendChild(canvas);
          wrapper.appendChild(pageHeader);
          wrapper.appendChild(canvasWrap);
          container.appendChild(wrapper);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to render PDF document."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    renderPages();
    return () => {
      cancelled = true;
    };
  }, [pdfBuffer, zoom, isSi]);

  return (
    <section
      onContextMenu={(e) => e.preventDefault()}
      className="select-none rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText
            className="h-4 w-4 shrink-0 text-[var(--brand-primary)]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--brand-primary)]">
              {fileName || (isSi ? "පාඨමාලා PDF සටහන්" : "Course Study Material (PDF)")}
            </h2>
            <p className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {isSi
                ? "කියවීම සඳහා පමණි (Read-Only)"
                : "Read-Only View"}
              {numPages > 0 && ` · ${numPages} ${isSi ? "පිටු" : numPages === 1 ? "page" : "pages"}`}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 0.75 || loading}
            className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-40 cursor-pointer"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-mono text-xs font-semibold text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 2.5 || loading}
            className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-40 cursor-pointer"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)]" />
          <span>{isSi ? "PDF ගොනුව පූරණය වෙමින් පවතී..." : "Loading PDF pages..."}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <div
        ref={containerRef}
        className={`mt-4 space-y-4 ${loading ? "opacity-40 pointer-events-none" : "opacity-100"}`}
      />
    </section>
  );
}
