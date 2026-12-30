import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, FileText } from "lucide-react";
import { getCurrentActor } from "@/modules/identity/http";
import {
  getModuleCourseById,
  getTrainingModuleById,
} from "@/modules/content/training-modules";
import { AppShell } from "@/components/app-shell";
import { ReadOnlyPdfViewer } from "@/components/readonly-pdf-viewer";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ locale: string; moduleId: string; courseId: string }>;
}) {
  const { locale, moduleId, courseId } = await params;
  const actor = await getCurrentActor();
  if (!actor) {
    redirect(`/${locale}/login`);
  }

  const [mod, course] = await Promise.all([
    getTrainingModuleById(moduleId),
    getModuleCourseById(courseId),
  ]);

  if (!mod || !course || course.moduleId !== mod.id) {
    notFound();
  }

  const locKey = locale as "en" | "si" | "ta";
  const isSi = locKey === "si";
  const moduleName = isSi ? mod.nameSi || mod.name : mod.name;
  const courseTitle = isSi ? course.titleSi || course.title : course.title;
  const courseDesc = isSi
    ? course.descriptionSi || course.description
    : course.description;

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Back Link */}
        <div>
          <Link
            href={`/${locale}/courses/${mod.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {isSi
              ? `මොඩියුලය ${mod.moduleNumber} (${moduleName}) වෙත ආපසු`
              : `Back to Module ${mod.moduleNumber} — ${moduleName}`}
          </Link>
        </div>

        {/* Top Slot: Video Player + Course Details */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs">
          <div className="relative aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${encodeURIComponent(course.youtubeVideoId)}?rel=0`}
              title={courseTitle}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>

          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 font-mono font-bold text-[var(--brand-primary)]">
                {isSi ? `මොඩියුලය ${mod.moduleNumber}` : `Module ${mod.moduleNumber}`}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {isSi
                  ? `දින ${course.completionDays} කින් අවසන් කළ යුතුයි`
                  : `${course.completionDays} day${course.completionDays === 1 ? "" : "s"} to complete`}
              </span>
            </div>

            <h1 className="mt-2.5 text-xl font-bold text-[var(--brand-primary)]">
              {courseTitle}
            </h1>
            <p className="mt-1.5 whitespace-pre-line text-sm text-[var(--text-muted)]">
              {courseDesc}
            </p>
          </div>
        </section>

        {/* Below Video Slot: Read-Only PDF Content */}
        {course.pdfFileId ? (
          <ReadOnlyPdfViewer
            fileId={course.pdfFileId}
            fileName={course.pdfFileName}
            locale={locKey}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-white p-8 text-center">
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
      </div>
    </AppShell>
  );
}
