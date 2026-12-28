import { redirect } from "next/navigation";
import { Award, Download } from "lucide-react";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listCertificatesForActor } from "@/modules/completion/service";
import { AppShell } from "@/components/app-shell";

export default async function CertificatesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const certs = preview ? [] : await listCertificatesForActor(actor);

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Award className="h-6 w-6 text-[var(--brand-accent)]" />
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Digital Certificates
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Certificates are automatically issued only after all 4 mandatory gates (Video ≥ 90%, MCQ Pass, Practical Pass, Supervisor Final Approval) are satisfied.
        </p>

        {certs.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
            No completed course certificates issued yet.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {certs.map((c) => (
              <article
                key={c.certificateId}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-4"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                    {c.certificateId}
                  </p>
                  <h2 className="mt-1 font-bold">{c.snapshot.courseTitle.en}</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {c.courseCode} v{c.courseVersionNumber} ·{" "}
                    {new Date(c.issuedAt).toLocaleDateString("en-GB", {
                      timeZone: "Asia/Colombo",
                    })}
                  </p>
                </div>
                <a
                  href={`/api/certificates/${encodeURIComponent(c.certificateId)}/pdf`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                >
                  <Download className="h-4 w-4" />
                  PDF
                </a>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
