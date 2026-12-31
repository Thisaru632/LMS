"use client";

import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";

const LOCALES = [
  { code: "en", label: "EN" },
  { code: "si", label: "සිං" },
  { code: "ta", label: "தமி" },
] as const;

export function LocaleSwitcher({ currentLocale }: { currentLocale: string }) {
  const pathname = usePathname();
  const router = useRouter();

  function switchLocale(nextLocale: string) {
    const segments = pathname.split("/");
    if (segments.length > 1 && ["en", "si", "ta"].includes(segments[1])) {
      segments[1] = nextLocale;
    } else {
      segments.splice(1, 0, nextLocale);
    }
    router.push(segments.join("/") || `/${nextLocale}`);
  }

  return (
    <>
      {/* Mobile: Compact Dropdown */}
      <div className="relative inline-flex items-center sm:hidden">
        <Globe
          className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <select
          aria-label="Language switcher"
          value={currentLocale}
          onChange={(e) => switchLocale(e.target.value)}
          className="h-8 rounded-lg border border-[var(--border-subtle)] bg-white pl-7 pr-6 text-xs font-semibold text-[var(--text-primary)] cursor-pointer focus:border-[var(--brand-primary)] focus:outline-none"
        >
          {LOCALES.map((loc) => (
            <option key={loc.code} value={loc.code}>
              {loc.label}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop: Inline Language Buttons */}
      <div
        className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white p-1"
        role="group"
        aria-label="Language switcher"
      >
        <Globe className="mx-1 h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
        {LOCALES.map((loc) => (
          <button
            key={loc.code}
            type="button"
            onClick={() => switchLocale(loc.code)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              currentLocale === loc.code
                ? "bg-[var(--brand-primary)] text-white"
                : "text-[var(--text-muted)] hover:bg-slate-100"
            }`}
            aria-pressed={currentLocale === loc.code}
          >
            {loc.label}
          </button>
        ))}
      </div>
    </>
  );
}
