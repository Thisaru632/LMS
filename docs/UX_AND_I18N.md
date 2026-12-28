# SENU Training Academy — UX, Design Direction & Multilingual (i18n) Plan

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)

---

## 1. Visual Design Direction (Pending Brand Sign-Off)

- **Brand Identity:** Clean, modern, professional enterprise hospitality & mobility aesthetic tailored to **Senu Cabs & Tours**.
- **Color Direction (Placeholder Tokens):** Distinct premium **deep ocean blue + emerald/teal green** palette (`--brand-primary`, `--brand-accent`, neutral slate surfaces, semantic status colors for Completed, In Progress, Overdue, Pending Approval). All palette tokens, logo mark, and certificate artwork remain isolated in CSS variables and placeholder assets until owner sign-off (`DEC-01`).
- **Originality:** Bespoke layout built with Tailwind CSS and shadcn/ui primitives; does not imitate any proprietary third-party LMS.
- **Data Integrity in UI:** All development/demo fixtures carry an explicit `TEST ONLY` badge. No fabricated rates, SOPs, or sales metrics.

---

## 2. Mobile-First Responsive Layout & Navigation

- **Breakpoints:** Mobile-first (`360px+` phones), Tablet (`768px+`), Desktop (`1024px+` / `1280px+`).
- **Navigation Shell:**
  - **Mobile:** Compact top bar (brand mark, locale switcher, notification bell, profile menu) + slide-over navigation drawer + sticky primary action bar where appropriate (e.g., "Continue Lesson").
  - **Desktop:** Collapsible left sidebar grouped by role capabilities + top utility bar (global search where permitted, `EN / සිං / தமி` locale switcher, notifications, user menu).
- **UI States:** Every data view implements explicit **Loading** (skeletons), **Empty** (actionable guidance), **Error** (recoverable retry message), and **Offline/Session-Expired** states.

---

## 3. Application Route Map (App Router with `[locale]`)

All user-facing routes live under `src/app/[locale]/` where `locale ∈ {en, si, ta}`.

| Route Pattern | Primary Audience | Purpose |
|---|---|---|
| `/[locale]/login` | Public | Email or username + password login, locale switcher, forgot-password link. |
| `/[locale]/register` | Public | Self-registration form (8 required personal fields + requested user type + photo upload). |
| `/[locale]/auth/setup-password` | Approved Applicant | Single-use expiring password setup link flow. |
| `/[locale]/auth/reset-password` | Active User | Self-service expiring password reset flow. |
| `/[locale]/dashboard` | All Authenticated | Role-tailored home: Learner next steps & due dates, Supervisor pending reviews, Management KPIs, Admin registration queue. |
| `/[locale]/courses` | Learner | Assigned learning paths, courses, progress bars, prerequisites, and due dates. |
| `/[locale]/courses/[courseId]` | Learner | Course overview, 4-gate completion checklist (Video 90%, MCQ, Practical, Supervisor Approval), module/lesson tree. |
| `/[locale]/courses/[courseId]/lessons/[lessonId]` | Learner | YouTube embedded player with progress indicator, PDF/Doc/Image viewer, missing-translation notice if applicable. |
| `/[locale]/courses/[courseId]/exam` | Learner | MCQ exam lobby (rules, attempts remaining, pass mark) & timed exam runner with server-synced countdown. |
| `/[locale]/courses/[courseId]/practical` | Learner | Practical checklist view, evidence upload, submission history, and supervisor feedback. |
| `/[locale]/certificates` | Learner | Earned certificates list with multilingual PDF download. |
| `/[locale]/calendar` | All Authenticated | Training calendar, course deadlines, and scheduled live sessions (authorized external link). |
| `/[locale]/notifications` | All Authenticated | In-app notification inbox with read/unread filter. |
| `/[locale]/profile` | All Authenticated | Own profile view (LMS ID, external ID, org placement, language preference, password change). |
| `/[locale]/supervisor/queue` | Supervisor / Trainer | Scoped learners' pending practical evaluations, Gate 4 final approvals, and overdue escalations. |
| `/[locale]/supervisor/learners/[userId]` | Supervisor / Trainer | Scoped learner progress, video/MCQ/practical details, approval action with comments. |
| `/[locale]/reports` | Management / Admin | Scoped analytics dashboard, completion/exam/time-spent tables, PDF & Excel exports. |
| `/[locale]/admin/registrations` | Admin / Super Admin | Pending registration queue, duplicate check warnings, approve (assign role/org/batch) or reject. |
| `/[locale]/admin/users` | Admin / Super Admin | User directory (masked PII by default), username updates, suspend/reactivate, extra exam attempt grants. |
| `/[locale]/admin/organization` | Super Admin / Admin | Manage Departments, Designations, Levels, Teams, Partner Groups, Batches, and Supervisor Delegations. |
| `/[locale]/admin/courses` | Admin / Super Admin | Course/Path/Module/Lesson builder, multilingual editor (`en`/`si`/`ta`), publish/version/archive, MCQ bank & practical rubric editor. |
| `/[locale]/admin/assignments` | Admin / Super Admin | Auto-assignment rule builder + manual assignment modal with rationale. |
| `/[locale]/admin/audit` | Super Admin | Filterable audit log viewer & export. |
| `/[locale]/admin/settings` | Super Admin | Retention policies, legal holds, idle timeout, branding placeholders, live class language setting. |

---

## 4. Multilingual (Sinhala, English, Tamil) Strategy

- **Supported Locales from Day 1:** English (`en`), Sinhala (`si`), and Tamil (`ta`) via `next-intl`.
- **Zero Hardcoded UI Strings:** All navigation, buttons, labels, validation errors, emails, and certificate labels come from typed message catalogs (`messages/en.json`, `messages/si.json`, `messages/ta.json`).
- **Course & Assessment Content Localization:**
  - Each course, module, lesson, MCQ item, rubric, and certificate field stores localized maps (`{ en?: string, si?: string, ta?: string }`).
  - **Missing-Content Indicator:** If a learner's selected language does not yet have company-approved content for a lesson, the UI clearly displays a localized banner (e.g., *"Sinhala version pending company approval — showing English"*) rather than failing silently or fabricating machine translations.
  - **Live Partner Programme Class Language:** Stored as a separate configurable setting per batch/live session (independent of the platform UI language).
- **Typography & Script Rendering:**
  - Web UI loads **Noto Sans** (Latin), **Noto Sans Sinhala**, and **Noto Sans Tamil** (with clean fallback stack) and generous line-height (`1.6–1.75`) so Sinhala/Tamil diacritics (kombuwa, ispilla, pulli) never clip.
  - **PDF & Certificate Fonts:** Verified in Phase 2 PoC using a shaping-capable engine (HTML-to-PDF via Chromium or HarfBuzz-backed renderer) so Sinhala/Tamil conjuncts render accurately on certificates and PDF reports.
- **Locale-Aware Formatting:** All timestamps stored in UTC and displayed in `Asia/Colombo` (or user locale) using `Intl.DateTimeFormat` and `Intl.NumberFormat`.

---

## 5. Accessibility (a11y) Baseline

- Target **WCAG 2.1 Level AA** compliance across all core flows.
- Full keyboard navigability (`Tab`, `Shift+Tab`, `Enter`, `Escape`) with visible focus rings and skip-to-content link.
- Minimum `4.5:1` text contrast (`3:1` for large text and UI components).
- Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`), explicit `<label>` bindings, `aria-live` regions for exam timer warnings and form errors, and `alt` text on images.
- Mobile touch targets ≥ `44 × 44 px`.
