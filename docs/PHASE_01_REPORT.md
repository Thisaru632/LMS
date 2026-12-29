# SENU Training Academy — Phase 01 Delivery & Gate 01 Report

**Status:** READY FOR OWNER APPROVAL (Gate 01)  
**Branch:** `phase-01/core-platform`  
**Baseline Commit (`main`):** `eefdae2` (`chore: Gate 0 approved planning baseline`)  
**Date:** 2026-12-28

---

## 1. Scope Completed vs. Intentionally Deferred

### Completed in Phase 01 (Core Platform)
- **Foundations & Security:** Next.js `16.5.3` (App Router, TypeScript), Tailwind CSS v4, Zod validation, security headers & CSP (`next.config.ts`), recursive PII-redacted structured logger (`src/lib/logger.ts`), sliding-window rate limiting, environment production guards (`src/lib/env.ts` blocks dev storage, mock email, default keys, and dev auth preview in production).
- **Database, Migrations & Bootstrap:** Dedicated MongoDB adapter (`src/lib/db.ts`) with atomic sequence counter (`LMS-XXXXXX`), 28 idempotent indexes (`src/lib/migrations.ts`, `npm run db:migrate:dry-run` / `db:migrate`), `TEST ONLY` synthetic seed (`npm run db:seed:test`, blocked in production), and one-time Super Admin bootstrap (`npm run bootstrap:super-admin`, zero hardcoded passwords/emails, refuses duplicate bootstrap).
- **Registration & Account Lifecycle:** Strict 8-field self-registration + requested user type (rejects role escalation), Sri Lankan NIC validation/masking/HMAC blind-index duplicate check, AES-256-GCM PII encryption, private magic-byte-validated photo upload (`dev_local` adapter), Admin approve/reject queue, atomic LMS ID + default username + Admin username change, single-use expiring password setup & reset tokens (dev mock mailbox), email or case-insensitive username login, session idle timeout, immediate session revocation on suspension, and authorized reactivation.
- **RBAC, Organization, Delegations & Retention:** Server-side deny-by-default RBAC (`src/modules/rbac/guard.ts`), configurable Departments/Designations/Employee Levels/Teams/Partner Groups/Batches with safe archive (`active: false`), time-bounded Supervisor Delegations with reason/audit/revocation, append-only hash-chained `auditLogs`, and retention policy / legal-hold / delete-request model (zero automatic purge or permanent deletion in Phase 01).
- **Content Administration Foundation:** Learning Paths CRUD, Courses CRUD (multilingual `en`/`si`/`ta`, 4-gate config, prerequisites with DFS cycle detection, tri-language publish readiness check, immutable `courseVersions` snapshots, archive).
- **Tri-Language Responsive UI (`en` / `si` / `ta`):** Localized App Router shell with Noto Sans / Sinhala / Tamil fonts, Login, Register, Forgot Password, Reset Password, Password Setup, Profile, Dashboard, Courses, Admin Registrations, Admin Users (masked PII), Admin Organization & Delegations, and Super Admin Audit Log.

### Intentionally Not Implemented in Phase 01 (Reserved for Phase 02 / 03)
- Auto-assignment rules engine, YouTube 90% playback tracking PoC, MCQ exam engine, practical rubric grading, Gate 4 completion & PDF certificate generation (**Phase 02**).
- Training calendar, scheduled reminder/escalation jobs, live email provider delivery, management analytics/PDF/Excel exports, k6 load testing, and backup/restore drill (**Phase 03**).
- Public production deployment, DNS cutover (`academy.senutours.lk`), or paid cloud services (**Separate Production Approval**).

---

## 2. Implemented Routes

### UI Routes (`/[locale]` where `locale ∈ {en, si, ta}`)
- `/[locale]/login`, `/[locale]/register`, `/[locale]/auth/setup-password`, `/[locale]/auth/forgot-password`, `/[locale]/auth/reset-password`
- `/[locale]/dashboard`, `/[locale]/profile`, `/[locale]/courses`
- `/[locale]/admin/registrations`, `/[locale]/admin/users`, `/[locale]/admin/organization`, `/[locale]/admin/audit`

### API Routes
- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me/locale`
- `POST /api/auth/setup-password`, `POST /api/auth/reset-password/request`, `POST /api/auth/reset-password/confirm`
- `POST /api/files/upload-photo`
- `GET /api/admin/registrations`, `POST /api/admin/registrations/[id]/approve`, `POST /api/admin/registrations/[id]/reject`
- `GET /api/admin/users`, `POST /api/admin/users/[id]/status`, `PATCH /api/admin/users/[id]/username`
- `GET/POST /api/organization/[entity]`, `PATCH /api/organization/[entity]/[id]`, `GET/POST /api/delegations`
- `GET/POST /api/learning-paths`, `GET/POST /api/courses`, `PATCH/POST /api/courses/[id]`
- `GET /api/admin/audit`, `GET/PUT /api/admin/retention`

---

## 3. Actual Test & Verification Results

| Check | Exact Command | Actual Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASSED** (`exit 0`, zero errors) |
| ESLint | `npm run lint` | **PASSED** (`exit 0`, zero warnings/errors) |
| Unit & Integration Tests | `npm test` | **PASSED** (`3/3 files, 14/14 tests, 6.01s` against real MongoDB via `mongodb-memory-server`) |
| Production Build | `npm run build` | **PASSED** (`exit 0`) |
| Live Atlas / External Email / R2 / Browser E2E | *(Skipped — awaiting owner DB URI & provider credentials)* | **SKIPPED** (explicitly deferred until dev DB/provider credentials are supplied) |

---

## 4. Known Defects, External Dependencies & Free-Tier Limitations

- **Next.js 16 Middleware Notice:** `src/middleware.ts` emits a deprecation notice recommending migration to the `proxy` convention; scheduled for Phase 02 cleanup.
- **Local Dev Preview Flag:** `.env.local` (gitignored) currently sets `DEV_PREVIEW_BYPASS_AUTH=true` solely for the owner's local visual preview while no `MONGODB_URI` is configured. Setting it to `false` (or removing it) restores full login immediately; production hard-blocks it.
- **Verified Free-Tier Realities (See `docs/DECISIONS.md`):**
  - **Vercel Hobby** is non-commercial only and caps crons to 1x/day (`DEC-05`).
  - **MongoDB Atlas M0** lacks automated PITR backups (`DEC-06`).
  - **Cloudflare R2** offers 10 GB free / \$0 egress but requires a payment method on file (`DEC-04`).
  - **Resend Free** enforces a 100/day hard cap; **Brevo Free** adds branding (`DEC-02`).

---

## 5. Rollback Steps

1. All Phase 01 changes are isolated on branch `phase-01/core-platform`.
2. To roll back cleanly to the Gate 0 planning baseline: `git checkout main` (`eefdae2`).
3. No existing Senu databases, ERP services, or DNS records were touched.
