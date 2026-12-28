# SENU Training Academy — Phase 03 Delivery & Gate 03 Release-Candidate Report

**Status:** RELEASE CANDIDATE — READY FOR GATE 03 OWNER APPROVAL  
**Branch:** `phase-03/operations-release` (preserving `phase-01/core-platform` `dd636aa` and `phase-02/training-assessment` `ef4c38c`)  
**Production Go-Live:** **BLOCKED** pending separate final written owner authorization (see `docs/RELEASE_RUNBOOK.md`).  
**Date:** 2026-12-28

---

## 1. Phase 03 Delivered Scope

1. **Calendar, Durable Outbox & Protected Scheduler (`src/modules/notifications/service.ts`):**
   - Training calendar & live session scheduling (`Asia/Colombo` display, UTC storage, HTTPS company-authorized meeting links only, scoped to learner's org placement).
   - Authenticated Notification Center (`/api/notifications`, `/[locale]/notifications`) with read/unread state and strict recipient isolation.
   - Protected job endpoint (`POST /api/internal/jobs/reminders`) requiring `x-cron-secret` (`INTERNAL_CRON_SECRET` via timing-safe comparison) or `SUPER_ADMIN` session — zero open unauthenticated cron endpoints.
   - Durable `notificationOutbox` with unique `idempotencyKey` per event/recipient/channel, retry/exponential backoff, failure visibility, and overdue escalation to scoped Supervisors without cross-scope privacy leaks.
2. **Management Analytics & Scoped PDF/Excel Exports (`src/modules/reporting/service.ts`):**
   - Real-data-derived scoped KPIs (`assigned`, `notStarted`, `inProgress`, `completed`, `overdue`, `pendingApproval`, `completionRatePct` with explicit denominator).
   - Exam metrics separating **unique learners attempted/passed** vs **total attempts**.
   - Video approximate active minutes & average coverage with mandatory disclaimer that LMS metrics do not represent workplace or sales performance.
   - Retraining list & controlled LMS-only learner ranking (no NIC, DOB, address, or photo PII in routine reports).
   - Scoped `.xlsx` (`exceljs`) with **formula-injection sanitization** (`sanitizeSpreadsheetCell`) and `.pdf` (`pdf-lib`) exports, each audited (`report.exported`).
3. **Isolated Backup/Restore Drill & 260-User / 60-VU Synthetic Load Benchmark (`tests/phase03-operations-analytics-backup-load.test.ts`):**
   - Executed real backup export from `senu_lms_p3_source` and full restore into clean `senu_lms_p3_restored`, verifying 100% collection counts and AES-256-GCM PII decryption round-trip.
   - Executed isolated synthetic load test with **260 synthetic accounts** (> 250 baseline) and **60 concurrent virtual users** (within 51–100 target):
     - **p50 latency:** `20.66 ms`
     - **p95 latency:** `73.45 ms`
     - **Error rate:** `0 / 60 (0.0%)`
     - *Honest Caveat:* Measured against isolated local `mongodb-memory-server` (in-process DB latency); live Atlas network/cold-start latency must be re-measured in an approved isolated preview environment before final production sign-off.

---

## 2. Actual Verification Results (All Phases 01 + 02 + 03)

| Check | Exact Command | Actual Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASSED** (`exit 0`, zero errors) |
| ESLint | `npm run lint` | **PASSED** (`exit 0`, zero errors) |
| Full Automated Test Suite | `npm test` | **PASSED** (`5/5 files, 18/18 tests, 7.57s` — zero regressions) |
| Production Build | `npm run build` | **PASSED** (`exit 0`, all 61 routes compiled) |
| Runtime Dependency Audit | `npm audit --omit=dev --audit-level=high` | **FLAGGED (5 advisories)** — 1 critical (`mongodb` 6.x → 8.0.0 major), 3 high (`zod` 3.x → 4.6.7 major; `exceljs` → `unzipper` zip-slip, mitigated because LMS only *writes* `.xlsx` and never unzips untrusted files), 1 moderate (`uuid` via `exceljs`). Tracked as pre-production upgrade items before go-live. |
| External Provider Live Tests (Atlas / R2 / SMTP / Preview URL) | *(Not run — no owner-approved external accounts/credentials yet)* | **SKIPPED** (explicitly documented as production go-live blockers) |

---

## 3. Verified Free-Tier Constraints & Cost Realities (No Unapproved Spend)

- **Vercel Hobby:** Non-commercial only per Vercel ToS and caps Cron Jobs to 1x/day → Production commercial launch requires **Vercel Pro** or an approved company VPS/Docker host (`DEC-05`).
- **MongoDB Atlas M0 Free:** 512 MB storage, shared CPU/RAM, **no automated PITR backups** → Recommend Atlas Flex/M10 for production reliability and automated backups (`DEC-06`).
- **Cloudflare R2:** 10 GB/mo free, \$0 egress, private buckets, *requires payment method on file* (`DEC-04`).
- **Email:** Resend Free (100/day hard cap), Brevo Free (300/day with branding), or Senu's existing `senutours.lk` authenticated SMTP (`DEC-02`).

---

## 4. Rollback Checkpoint

- Release candidate branch: `phase-03/operations-release`.
- Rollback to Gate 02: `git checkout phase-02/training-assessment` (`ef4c38c`).
- Rollback to Gate 01: `git checkout phase-01/core-platform` (`dd636aa`).
