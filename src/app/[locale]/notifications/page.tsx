import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { getEnv } from "@/lib/env";
import { getCurrentActor, isDevPreviewNoDb } from "@/modules/identity/http";
import { listNotificationsForActor } from "@/modules/notifications/service";
import { AppShell } from "@/components/app-shell";

export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await getCurrentActor();
  if (!actor) redirect(`/${locale}/login`);

  const env = getEnv();
  const preview = isDevPreviewNoDb() && !env.MONGODB_URI;
  const items = preview ? [] : await listNotificationsForActor(actor);

  return (
    <AppShell locale={locale} actor={actor}>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Bell className="h-6 w-6 text-[var(--brand-accent)]" />
          <h1 className="text-xl font-bold text-[var(--brand-primary)]">
            Notification Center
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          In-app and email notifications only (no SMS/WhatsApp). Strictly scoped to your own account.
        </p>

        {items.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
            You have no notifications.
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--border-subtle)]">
            {items.map((n) => (
              <li key={n._id!.toHexString()} className="py-3">
                <p className="font-semibold text-sm">{n.title}</p>
                <p className="text-xs text-[var(--text-muted)]">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
