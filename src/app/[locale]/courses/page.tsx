import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listTrainingModules } from "@/modules/content/training-modules";
import { AppShell } from "@/components/app-shell";
import { TrainingModulesView } from "@/components/training-modules-view";

export default async function CoursesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) {
    redirect(`/${locale}/login`);
  }

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const modules = preview ? [] : await listTrainingModules();

  return (
    <AppShell locale={locale} actor={actor}>
      <TrainingModulesView
        modules={modules}
        locale={locale as "en" | "si" | "ta"}
        isSuperAdmin={actor.role === "SUPER_ADMIN"}
        preview={preview}
      />
    </AppShell>
  );
}
