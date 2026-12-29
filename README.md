# SENU Training Academy — Standalone LMS

Standalone, modular, tri-language (`en`, `si`, `ta`) Learning Management System built for **Senu Cabs & Tours** (initial rollout: Call Center employees and Partner Programme Booking Coordinators; configurable for future departments without rebuilding).

- **Stack:** Next.js 16.5.x (App Router, TypeScript), Tailwind CSS v4, MongoDB Atlas (dedicated LMS database — never connected to Senu ERP), `next-intl`, `zod`, `pdf-lib`, `exceljs`.
- **Timezone:** UTC storage, `Asia/Colombo` display.
- **Target Production Domain:** `academy.senutours.lk` (not yet connected; requires separate final written go-live approval).

## Local Development Setup

1. Copy `.env.example` to `.env.local` and configure `MONGODB_URI` (dedicated dev LMS database) and 32-byte hex keys (`PII_ENCRYPTION_KEY`, `NIC_INDEX_KEY`).
2. Install dependencies: `npm install`
3. Preview/apply DB indexes:
   - `npm run db:migrate:dry-run`
   - `npm run db:migrate`
4. One-time Super Admin bootstrap (zero hardcoded defaults):
   - Set `BOOTSTRAP_FULL_NAME`, `BOOTSTRAP_EMAIL`, `BOOTSTRAP_NIC`, `BOOTSTRAP_MOBILE`, `BOOTSTRAP_PASSWORD` in shell and run `npm run bootstrap:super-admin`.
5. Optional `TEST ONLY` synthetic seed (non-production only):
   - `ALLOW_TEST_SEED=true npm run db:seed:test`
6. Run locally: `npm run dev`

## Verification Scripts

- `npm run typecheck` — Strict TypeScript check
- `npm run lint` — ESLint (Next.js 16 flat config)
- `npm test` — Full Vitest unit & MongoDB-backed integration test suite (`tests/`)
- `npm run build` — Production build verification

## Documentation Index (`docs/`)

- `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/RBAC_MATRIX.md`, `docs/UX_AND_I18N.md`, `docs/SECURITY_AND_PRIVACY.md`, `docs/DECISIONS.md`
- `docs/PHASE_01_REPORT.md`, `docs/PHASE_02_REPORT.md`, `docs/YOUTUBE_TRACKING_POC.md`, `docs/PHASE_03_REPORT.md`
- `docs/UAT_CHECKLIST.md`, `docs/RELEASE_RUNBOOK.md`, `docs/PHASE_STATUS.md`
