import Link from "next/link";
import {
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  Calendar,
  Award,
  ArrowRight,
  LogIn,
  UserPlus,
  LayoutDashboard,
} from "lucide-react";
import { getCurrentActor } from "@/modules/identity/http";
import { LocaleSwitcher } from "@/components/locale-switcher";

const LANDING_COPY = {
  en: {
    badge: "Senu Cabs & Tours · Official Learning Portal",
    heroTitle: "SENU Learning Academy",
    heroSubtitle:
      "Structured online training, assessments, live sessions, and digital certification for Senu Cabs & Tours teams and Partner Programme coordinators.",
    signIn: "Sign In",
    register: "Register",
    goDashboard: "Go to Dashboard",
    browseCourses: "View Modules",
    sectionTitle: "What You Can Do Inside the Academy",
    features: [
      {
        title: "Structured Modules & Courses",
        desc: "Watch training videos, follow read-only PDF study guides, and review recorded sessions at your own pace.",
      },
      {
        title: "MCQ & Essay Assessments",
        desc: "Complete scheduled level-wise exams and track your scores and feedback in one place.",
      },
      {
        title: "Training Calendar & Live Sessions",
        desc: "Stay updated with upcoming exams, batch schedules, and live online training links.",
      },
      {
        title: "Verified Digital Certificates",
        desc: "Earn and download official completion certificates once all training gates are approved.",
      },
    ],
    footer: "SENU Learning Academy — Senu Cabs & Tours. All rights reserved.",
  },
  si: {
    badge: "Senu Cabs & Tours · නිල පුහුණු පද්ධතිය",
    heroTitle: "SENU Learning Academy",
    heroSubtitle:
      "Senu Cabs & Tours කාර්ය මණ්ඩලය සහ Partner Programme සම්බන්ධීකාරකවරුන් සඳහා වන විධිමත් මාර්ගගත පුහුණු, විභාග සහ සහතිකපත් පද්ධතිය.",
    signIn: "පිවිසෙන්න (Sign In)",
    register: "ලියාපදිංචි වන්න (Register)",
    goDashboard: "Dashboard වෙත යන්න",
    browseCourses: "පාඨමාලා බලන්න",
    sectionTitle: "පද්ධතිය තුළ ඇති ප්‍රධාන පහසුකම්",
    features: [
      {
        title: "විධිමත් පුහුණු මොඩියුල",
        desc: "පුහුණු වීඩියෝ, PDF සටහන් සහ රැස්වීම් පටිගත කිරීම් පිළිවෙළකට අධ්‍යයනය කරන්න.",
      },
      {
        title: "MCQ සහ Essay විභාග",
        desc: "Level අනුව පවත්වන විභාග වලට මුහුණ දී ඔබේ ප්‍රතිඵල එක් තැනකින් බලාගන්න.",
      },
      {
        title: "පුහුණු දින දර්ශනය සහ සජීවී සැසි",
        desc: "ඉදිරි විභාග දින සහ සජීවී පුහුණු සැසි (Live Sessions) පහසුවෙන් follow කරන්න.",
      },
      {
        title: "ඩිජිටල් සහතිකපත්",
        desc: "සියලුම පුහුණු අදියර සාර්ථකව අවසන් කළ පසු නිල ඩිජිටල් සහතිකපත ලබාගන්න.",
      },
    ],
    footer: "SENU Learning Academy — Senu Cabs & Tours.",
  },
  ta: {
    badge: "Senu Cabs & Tours · அதிகாரப்பூர்வ பயிற்சி தளம்",
    heroTitle: "SENU Learning Academy",
    heroSubtitle:
      "Senu Cabs & Tours ஊழியர்கள் மற்றும் பங்குதாரர் ஒருங்கிணைப்பாளர்களுக்கான முறையான ஆன்லைன் பயிற்சி, தேர்வுகள் மற்றும் சான்றிதழ் தளம்.",
    signIn: "உள்நுழைய (Sign In)",
    register: "பதிவு செய்க (Register)",
    goDashboard: "டாஷ்போர்டுக்குச் செல்லவும்",
    browseCourses: "பாடநெறிகளைக் காண்க",
    sectionTitle: "முக்கிய அம்சங்கள்",
    features: [
      {
        title: "முறையான பயிற்சி தொகுதிகள்",
        desc: "பயிற்சி வீடியோக்கள், PDF வழிகாட்டிகள் மற்றும் பதிவு செய்யப்பட்ட அமர்வுகளைப் படிக்கவும்.",
      },
      {
        title: "MCQ & கட்டுரைத் தேர்வுகள்",
        desc: "நிலை வாரியான தேர்வுகளை எழுதி முடிவுகளை உடனுக்குடன் பார்வையிடவும்.",
      },
      {
        title: "பயிற்சி நாட்காட்டி & நேரலை அமர்வுகள்",
        desc: "வரவிருக்கும் தேர்வுகள் மற்றும் நேரலை பயிற்சி அமர்வுகளை எளிதாக அறியவும்.",
      },
      {
        title: "டிஜிட்டல் சான்றிதழ்கள்",
        desc: "அனைத்து பயிற்சி நிலைகளையும் முடித்தவுடன் அதிகாரப்பூர்வ சான்றிதழைப் பெறவும்.",
      },
    ],
    footer: "SENU Learning Academy — Senu Cabs & Tours.",
  },
} as const;

const FEATURE_ICONS = [BookOpen, ClipboardCheck, Calendar, Award];

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const locKey = (locale === "si" || locale === "ta" ? locale : "en") as
    | "en"
    | "si"
    | "ta";
  const copy = LANDING_COPY[locKey];
  const actor = await getCurrentActor();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-bg)] text-[var(--text-primary)]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur">
        <div className="flex w-full items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-10">
          <Link href={`/${locale}`} className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-accent)] text-white shadow-xs">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-sm font-bold text-[var(--brand-primary)] leading-tight">
                SENU Learning Academy
              </p>
              <p className="hidden sm:block truncate text-[11px] text-[var(--text-muted)]">
                Senu Cabs &amp; Tours
              </p>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LocaleSwitcher currentLocale={locale} />
            {actor ? (
              <>
                <Link
                  href={`/${locale}/profile`}
                  title={actor.fullName}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-slate-50/80 p-0.5 sm:py-1 sm:pl-1 sm:pr-3 hover:bg-slate-100 transition-colors"
                >
                  {actor.profilePhotoFileId &&
                    /^[0-9a-fA-F]{24}$/.test(actor.profilePhotoFileId) ? (
                    <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full border border-[var(--brand-primary)]/20 bg-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/files/${encodeURIComponent(actor.profilePhotoFileId)}`}
                        alt={actor.fullName}
                        className="h-full w-full object-cover"
                      />
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11px] font-bold text-white">
                      {actor.fullName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase() ?? "")
                        .join("") || "U"}
                    </span>
                  )}
                  <span className="hidden max-w-[140px] truncate text-xs font-semibold text-[var(--text-primary)] sm:inline">
                    {actor.fullName}
                  </span>
                </Link>
                <Link
                  href={`/${locale}/dashboard`}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--brand-primary-hover)] transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.goDashboard}</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href={`/${locale}/login`}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-slate-50 transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.signIn}</span>
                </Link>
                <Link
                  href={`/${locale}/register`}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[var(--brand-primary-hover)] transition-colors"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.register}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-gradient-to-br from-[#0b4f6c] via-[#0d627d] to-[#0f9d76] text-white">
          <div className="w-full px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                {copy.badge}
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                {copy.heroTitle}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-white/90 sm:text-base">
                {copy.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {actor ? (
                  <>
                    <Link
                      href={`/${locale}/dashboard`}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[var(--brand-primary)] shadow-md hover:bg-slate-50 transition-colors"
                    >
                      <span>{copy.goDashboard}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/${locale}/courses`}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.browseCourses}</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/${locale}/login`}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[var(--brand-primary)] shadow-md hover:bg-slate-50 transition-colors"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.signIn}</span>
                    </Link>
                    <Link
                      href={`/${locale}/register`}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-xs hover:bg-white/25 transition-colors"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.register}</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="w-full px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
          <h2 className="text-lg font-bold text-[var(--brand-primary)] sm:text-xl">
            {copy.sectionTitle}
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx];
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-white p-5 shadow-xs"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-accent-soft)] text-[var(--brand-primary)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-[var(--text-primary)]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-white">
        <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[var(--text-muted)] sm:px-6 lg:px-10">
          <p>{copy.footer}</p>
          {!actor && (
            <div className="flex items-center gap-4">
              <Link href={`/${locale}/login`} className="hover:text-[var(--brand-primary)]">
                {copy.signIn}
              </Link>
              <Link href={`/${locale}/register`} className="hover:text-[var(--brand-primary)]">
                {copy.register}
              </Link>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
