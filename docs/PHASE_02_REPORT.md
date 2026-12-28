# SENU Training Academy — Phase 02 Delivery & Gate 02 Report

**Status:** READY FOR OWNER APPROVAL (Gate 02)  
**Branch:** `phase-02/training-assessment` (branched from `phase-01/core-platform` `dd636aa`)  
**Date:** 2026-12-28

---

## 1. Delivered Scope (End-to-End Training Journey)

1. **Assignment Rules, Re-Evaluation & Prerequisite Gating (`src/modules/assignments/service.ts`):**
   - Configurable rules matching `Department + Designation + Employee Level + Partner Group + Batch` with due-date calculation.
   - Idempotent auto-assignment evaluation preserving prior completed enrollments and version history across role/department transfers.
   - Authorized manual assignment with mandatory rationale and audit log.
   - Server-side prerequisite enforcement blocking direct video/exam/practical routes for locked courses (`403 PREREQUISITE_LOCKED`).
2. **YouTube Embedded Video Tracking PoC & Gate 1 (`src/modules/learning/video.ts`, `src/components/youtube-player-tracker.tsx`, `docs/YOUTUBE_TRACKING_POC.md`):**
   - Official YouTube IFrame Player API integration (no scraping, downloading, or control circumvention).
   - Server-side bounded interval coalescing (`mergeWatchedIntervals`), anti-skip validation (deltas > 45s ignored), anti-replay overlap deduplication, ownership & lesson-version checks, resume position, and strict **≥ 90% distinct coverage** gate (`89%` stays incomplete; `90%` passes).
   - Visible UI caveat banner disclosing unlisted-URL and client-signal limitations.
3. **MCQ Examination Engine (`src/modules/exams/service.ts`):**
   - Versioned multilingual question banks (Admin/Super Admin only; no answer-option shuffling or negative marking per spec).
   - Randomized question selection pinned to active bank version; **`correctOptionId` strictly stripped** from learner DTOs.
   - Server-authoritative timer (`expiresAt`), draft answer save/resume, atomic conditional submit preventing double-submission races, deterministic server-side scoring, attempt limit enforcement, and audited Admin extra-attempt grants with rationale.
4. **Practical Assessment & Scoped Supervisor Workflow (`src/modules/practical/service.ts`):**
   - Supports checklist observation, private evidence file submission (`GET /api/files/[fileId]` with ownership/scope check), and live role-play.
   - Scoped Supervisor (or valid active time-bounded delegate with `delegationId` audit) records criterion scores, grade, comments, pass/fail, and preserves full reassessment history.
5. **Centralized 4-Gate Completion State Machine & PDF Certificates (`src/modules/completion/service.ts`, `src/modules/certificates/pdf.ts`):**
   - Server-authoritative Gate 4 approval blocks premature completion (`400 GATES_INCOMPLETE`) unless Video ≥ 90%, MCQ Pass, and Practical Pass are all satisfied.
   - Atomic conditional transition to `COMPLETED` with immutable `completionSnapshot`; rejection returns learner to `REMEDIATION_REQUIRED` with comments.
   - Idempotent automatic certificate issuance (`CERT-XXXXXX`, unique index on `enrollmentId`) generating downloadable PDF (`pdf-lib`, placeholder Senu blue/green template pending `DEC-01`, no public QR or expiry per spec).
   - Durable internal domain events emitted to `domainEvents` with truthful `PENDING_DELIVERY` status for Phase 03.

---

## 2. Actual Test & Verification Results

| Check | Exact Command | Actual Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASSED** (`exit 0`, zero errors) |
| ESLint | `npm run lint` | **PASSED** (`exit 0`, zero warnings/errors) |
| Phase 01 + Phase 02 Tests | `npm test` | **PASSED** (`4/4 files, 15/15 tests, 5.71s` against real MongoDB via `mongodb-memory-server`) |
| Production Build | `npm run build` | **PASSED** (`exit 0`) |
| Live YouTube Embed / Browser E2E / Sinhala-Tamil TTF PDF Render | *(Skipped — awaiting official YouTube URLs `DEC-03`, brand template `DEC-01`, and dev `MONGODB_URI`)* | **SKIPPED** (explicitly documented below) |

---

## 3. Honest Limitations & Open Owner Decisions

- **YouTube Tracking Limitations (`docs/YOUTUBE_TRACKING_POC.md`):** Unlisted YouTube links are not private, observed playback does not prove physical attention, and browser-reported signals cannot be 100% tamper-proof.
- **Certificate Branding & Sinhala/Tamil PDF Fonts (`DEC-01`):** Certificate PDF currently uses the approved placeholder Senu blue/green frame and ASCII-safe StandardFonts. Bundling Noto Sans Sinhala & Noto Sans Tamil TTF fonts + official Senu logo/wording is tracked for owner approval (`DEC-01`) before UAT.
- **No Phase 01 Regressions:** All 14 Phase 01 tests continue to pass unchanged.

---

## 4. Rollback & Backup Notes

- Phase 02 DB changes are strictly additive (14 new idempotent indexes in `src/lib/migrations.ts`, zero destructive migrations).
- Rolling back to Gate 01 requires only `git checkout phase-01/core-platform` (`dd636aa`).
