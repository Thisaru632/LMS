# SENU Training Academy — Technical Architecture

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)  
**Architecture Style:** Modular Monolith (Next.js App Router + TypeScript + MongoDB Atlas)

---

## 1. System Overview & Stack Selection

SENU Training Academy is designed as a **modular monolith** with strict domain boundaries, server-authoritative business logic, and pluggable infrastructure adapters.

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js 16.5.x (Active LTS, App Router, TypeScript) | Unified SSR/RSC + Route Handlers, strong server/client boundary, active LTS through late 2028. |
| **UI & Styling** | Tailwind CSS + shadcn/ui + Lucide icons | Accessible Radix-based primitives, responsive mobile-first layout, custom Senu theme tokens. |
| **Validation** | Zod | Shared typed schemas for API payloads, forms, and environment variables. |
| **Database** | MongoDB Atlas (official `mongodb` driver or Mongoose with strict schemas & JSON Schema validation) | Flexible document model for multilingual content & rubrics, atomic counters, rich indexing. *Recommendation: official `mongodb` driver + Zod domain mappers for zero-magic predictable queries, or Mongoose 8 strict mode.* |
| **Authentication** | Custom session-based auth (Argon2id via `@node-rs/argon2` or Node built-in `crypto.scrypt`, DB-backed opaque session tokens) | Full control over immediate session revocation on suspension, idle timeouts, email-or-username login, and single-use setup/reset tokens without vendor lock-in. |
| **Internationalization** | `next-intl` | First-class Next.js App Router support for `en`, `si`, `ta` with typed keys and locale-aware date/number formatting. |
| **PDF & Excel** | Playwright/Chromium or `@react-pdf/renderer` / `pdf-lib` with embedded Noto Sans Sinhala & Noto Sans Tamil fonts (verified in PoC); `exceljs` for `.xlsx` | Reliable Indic script (Sinhala/Tamil) shaping is critical; standard PDF libraries often break Sinhala/Tamil conjuncts—HTML-to-PDF or HarfBuzz-backed shaping will be verified in Gate 02. |
| **Testing** | Vitest (unit/integration), Playwright (E2E/mobile/i18n), k6 (load testing) | Fast TypeScript test execution and real browser verification. |

---

## 2. Modular Monolith Boundaries

All server-side code lives under `src/modules/<domain>/` with explicit service interfaces. UI components and Route Handlers never access MongoDB collections directly.

```mermaid
flowchart LR
    UI["Next.js App Router UI (en / si / ta)"] --> API["Route Handlers & Server Actions"]
    API --> AUTHZ["Central Auth & RBAC/Scope Guard"]
    AUTHZ --> M1["identity"]
    AUTHZ --> M2["organization"]
    AUTHZ --> M3["content"]
    AUTHZ --> M4["assignments"]
    AUTHZ --> M5["learning-events"]
    AUTHZ --> M6["exams"]
    AUTHZ --> M7["practical"]
    AUTHZ --> M8["approvals"]
    AUTHZ --> M9["notifications"]
    AUTHZ --> M10["certificates"]
    AUTHZ --> M11["reporting"]
    AUTHZ --> M12["operations / retention"]
    M1 & M2 & M3 & M4 & M5 & M6 & M7 & M8 & M9 & M10 & M11 & M12 --> AUDIT["audit (Append-Only Logger)"]
    M1 & M3 & M7 & M10 --> STORAGE["Storage Adapter (R2 / Local Dev)"]
    M9 --> EMAIL["Email Adapter (Resend / Brevo / Dev Mock)"]
    M1 & M2 & M3 & M4 & M5 & M6 & M7 & M8 & M9 & M10 & M11 & M12 --> DB[("MongoDB Atlas — Dedicated LMS DB")]
```

| Module | Owned Responsibilities |
|---|---|
| `identity` | Registration requests, duplicate checks, LMS ID/username generation, password hashing, sessions, password setup/reset tokens, suspension/reactivation. |
| `organization` | Departments, designations, employee levels, teams, partner groups, batches, supervisor scopes, temporary delegations. |
| `content` | Learning paths, courses, immutable course versions, modules, lessons, multilingual content blocks, material file references. |
| `assignments` | Rule-based automatic enrollment (`Dept + Designation + Level + PartnerGroup + Batch`), idempotent re-evaluation on profile change, manual assignments. |
| `learning-events` | YouTube playback heartbeat ingestion, interval merging (`[start, end]`), 90% coverage computation, resume position, replay logs. |
| `exams` | Versioned question banks, randomized attempt generation, server-authoritative timers & grading, extra attempt grants with rationale. |
| `practical` | Practical rubrics, learner evidence submission metadata, supervisor criterion scoring, feedback, reassessment cycles. |
| `approvals` | 4-gate eligibility verification, scoped supervisor final approval/rejection, completion snapshot creation. |
| `notifications` | Training calendar events, in-app inbox, durable notification outbox, deadline/overdue reminder & escalation jobs. |
| `certificates` | Deterministic idempotent issuance on final completion, unique Certificate ID, multilingual PDF generation & scoped download. |
| `reporting` | Bounded aggregation pipelines, KPI calculations with explicit denominators, permission-checked PDF/Excel exports. |
| `audit` | Append-only audit trail for security, RBAC, approval, override, export, and retention events. |
| `operations` | Retention policies, archive/deletion approval queue, legal/audit holds, system settings, health checks. |

---

## 3. MongoDB Data Model & Indexing Strategy

All collections reside in a dedicated MongoDB database (e.g., `senu_lms_dev`, `senu_lms_preview`, `senu_lms_prod`). Every document stores UTC timestamps (`createdAt`, `updatedAt`). Unbounded arrays are strictly avoided—child records (intervals, attempts, audit logs, outbox items) use separate collections with pagination.

### 3.1 Core Collections & Key Indexes

| Collection | Purpose & Key Fields | Critical Indexes |
|---|---|---|
| `counters` | Atomic sequence generator (`_id: "lms_id" \| "cert_id"`, `seq`) via `findOneAndUpdate($inc)` | `_id` (unique) |
| `users` | `lmsId`, `usernameNormalized`, `emailNormalized`, `externalId`, `status`, `roleId`, `orgScope`, `profile` (encrypted PII fields + `nicBlindIndex`), `passwordHash`, `sessionVersion` | Unique: `lmsId`, `usernameNormalized`, `emailNormalized`, `nicBlindIndex`; Index: `(status, orgScope.departmentId, orgScope.partnerGroupId)` |
| `registrationRequests` | Pending/Rejected applications (`8 required fields`, `requestedUserType`, `status`, `reviewedBy`, `reviewedAt`, `rejectionReason`) | Index: `(status, createdAt)`, `emailNormalized`, `nicBlindIndex` |
| `sessions` | `tokenHash`, `userId`, `sessionVersion`, `expiresAt`, `lastActiveAt`, `ipHash`, `userAgent` | Unique: `tokenHash`; TTL Index: `expiresAt`; Index: `userId` |
| `authTokens` | Single-use hashed tokens (`type: setup \| reset`, `tokenHash`, `userId`, `expiresAt`, `usedAt`) | Unique: `tokenHash`; TTL Index: `expiresAt` |
| `departments`, `designations`, `employeeLevels`, `teams`, `partnerGroups`, `batches` | Configurable org taxonomy (`code`, `name: {en, si, ta}`, `active`, `sortOrder`) | Unique: `code`; Index: `active` |
| `supervisorDelegations` | `fromSupervisorId`, `toSupervisorId`, `scopes`, `startAt`, `endAt`, `reason`, `delegatedBy`, `revokedAt` | Index: `(toSupervisorId, startAt, endAt)` |
| `learningPaths` | Ordered programme definitions (`code`, `title: {en,si,ta}`, `courseIds`, `status`) | Unique: `code` |
| `courses` | Course shell (`code`, `currentPublishedVersionId`, `status`, `prerequisites`) | Unique: `code`; Index: `status` |
| `courseVersions` | Immutable published snapshot (`courseId`, `versionNumber`, `title/desc {en,si,ta}`, `gatesConfig`, `mcqConfig`, `practicalConfig`, `publishedAt`) | Unique: `(courseId, versionNumber)` |
| `modules` & `lessons` | Linked to `courseVersionId`; `order`, `type` (`youtube \| pdf \| doc \| image \| text`), `localizedContent`, `requiredForCompletion`, `durationSec` | Index: `(courseVersionId, order)` |
| `assignmentRules` | Auto-assignment criteria (`departmentId`, `designationId`, `levelId`, `partnerGroupId`, `batchId`, `courseId`, `dueDays`, `active`) | Index: `(active, departmentId, designationId, levelId)` |
| `enrollments` | `userId`, `courseId`, `courseVersionId`, `source` (`auto \| manual`), `status`, `dueAt`, `gateStatus: {video, mcq, practical, supervisor}`, `completedAt`, `completionSnapshot` | Unique: `(userId, courseId, courseVersionId)`; Index: `(status, dueAt)`, `(userId, status)` |
| `videoProgress` | Per `(enrollmentId, lessonId)`: `mergedIntervals: [[s,e]]` (capped & coalesced server-side), `distinctWatchedSec`, `coveragePct`, `resumeSec`, `replayCount`, `activeTimeSec`, `lastHeartbeatAt` | Unique: `(enrollmentId, lessonId)` |
| `questionBanks` & `assessmentVersions` | Versioned MCQ items (`courseVersionId`, `localizedStem`, `options`, `correctOptionId` — never serialized to learner DTOs) | Index: `(courseVersionId, active)` |
| `examAttempts` | `enrollmentId`, `userId`, `assessmentVersionId`, `attemptNumber`, `questionIds`, `startedAt`, `expiresAt`, `submittedAt`, `answers`, `scorePct`, `passed`, `extraAttemptGrant` | Unique: `(enrollmentId, attemptNumber)`; Index: `(userId, submittedAt)` |
| `practicalSubmissions` | `enrollmentId`, `rubricVersionId`, `evidenceFileIds`, `status`, `evaluations[]` (bounded reassessment records: `supervisorId`, `criteriaScores`, `grade`, `comments`, `passed`, `evaluatedAt`) | Index: `(enrollmentId, status)` |
| `completionApprovals` | Final Gate 4 decisions (`enrollmentId`, `supervisorId`, `delegationId`, `decision`, `comments`, `gateSnapshot`, `decidedAt`) | Index: `(enrollmentId, decidedAt)` |
| `certificates` | `certificateId` (unique), `enrollmentId`, `userId`, `courseVersionId`, `issuedAt`, `snapshot` (learner name, course title, score), `fileAssetId` | Unique: `certificateId`, `enrollmentId`; Index: `userId` |
| `trainingEvents` | Calendar & scheduled live sessions (`title {en,si,ta}`, `startAt`, `endAt`, `meetingUrl`, `targetScopes`, `batchId`) | Index: `(startAt, endAt)` |
| `notifications` | In-app inbox (`userId`, `type`, `titleKey`, `payload`, `readAt`, `createdAt`) | Index: `(userId, readAt, createdAt)` |
| `notificationOutbox` | Durable delivery queue (`idempotencyKey`, `channel: email \| in_app`, `status`, `attempts`, `nextRetryAt`, `lastError`, `sentAt`) | Unique: `idempotencyKey`; Index: `(status, nextRetryAt)` |
| `fileAssets` | Private storage metadata (`storageKey`, `ownerUserId`, `category`, `mimeType`, `sizeBytes`, `sha256`, `scanStatus`, `accessPolicy`) | Unique: `storageKey`; Index: `(category, ownerUserId)` |
| `auditLogs` | Append-only critical events (`actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, `beforeHash`, `metadata`, `prevEventHash`, `eventHash`, `createdAt`) | Index: `(createdAt, action)`, `(resourceType, resourceId)` |
| `retentionPolicies` & `systemSettings` | Retention schedules, legal holds, branding placeholders, idle timeout config | Unique: `key` |

---

## 4. Authentication, Tenancy & Scoping

1. **Deny-by-Default Authorization:** Every Route Handler and Server Action invokes `requireAuth()` and `requirePermission(actor, permission, targetScope)` before touching data.
2. **Email or Username Sign-In:** Login input is normalized (trimmed, lowercased) and matched against `emailNormalized` or `usernameNormalized`. Generic error messages prevent account enumeration.
3. **Immediate Revocation:** Suspending a user increments `users.sessionVersion` and deletes all rows in `sessions` for that `userId`. Session validation checks `session.sessionVersion === user.sessionVersion && user.status === 'ACTIVE'`.
4. **Scoped Queries:** Supervisor and Report Viewer queries always inject a mandatory MongoDB filter derived from the user's assigned scopes + active non-expired `supervisorDelegations`. Client-supplied scope filters are intersected with permitted scopes, never trusted raw.

---

## 5. External Adapters & Provider Verification (Free-Tier Reality Check)

Per Master Prompt Section 2, official provider terms and limits were verified prior to proposing implementation:

| Capability | Recommended Production Adapter | Verified Free-Tier Terms & Limits | Development Adapter | Blocking Decision / Risk |
|---|---|---|---|---|
| **Hosting** | Vercel (or approved commercial Node host) | **Vercel Hobby is strictly non-commercial** per Vercel ToS and caps Cron Jobs to **1x/day**. Commercial use for Senu requires **Vercel Pro** (paid) or an approved alternative. | Local Next.js dev + isolated preview | Owner must decide commercial hosting tier before production launch (`DEC-05`). |
| **Database** | MongoDB Atlas | **M0 Free:** 512 MB storage, shared RAM/CPU, 500 max concurrent connections, **no automated continuous/PITR backups** (manual `mongodump` only). | Dedicated Atlas M0 (dev/preview) or local MongoDB | M0 is viable for dev/preview, but production backups & 51–100 concurrent load require evaluating Flex/M10 (`DEC-06`). |
| **Private File Storage** | Cloudflare R2 (S3-compatible private bucket) | **R2 Free Tier:** 10 GB/mo storage, 1M Class A ops, 10M Class B ops, **$0 egress**, private buckets by default. *Note: Cloudflare requires a payment method on file to enable R2.* | Local private filesystem directory (outside `public/`) served via authenticated API | Production blocked until owner approves R2 (or alternative private S3 bucket) (`DEC-04`). |
| **Transactional Email** | Resend, Brevo, or Senu's existing authenticated SMTP (Google Workspace / M365) | **Resend Free:** 3,000/mo, **100/day hard cap** (429 error on excess), 3 custom domains, no branding. **Brevo Free:** **300/day**, custom domain, includes Brevo branding on free tier. | Console/File mock + Mailpit/Ethereal test mailbox | 100/day (Resend) can throttle batch onboarding bursts; owner must choose verified sender (`DEC-02`). |
| **Scheduler / Reminders** | External/Platform Cron calling authenticated `/api/internal/jobs/*` endpoint with durable outbox | Vercel Hobby limits cron to daily; Pro supports frequent schedules. | Manual trigger / local script | Aligns with hosting decision (`DEC-05`). |
| **Video Playback** | Official YouTube IFrame Player API | Free, no LMS video hosting cost. **Known limitations:** unlisted URLs can be shared, player events cannot prove physical attention, and client signals can be spoofed despite server interval checks. | Official YouTube IFrame Player (unlisted test video) | Disclosed in `PROJECT_SPEC.md` and validated via PoC in Phase 2 (`DEC-03`). |

---

## 6. Capacity & Performance Plan (250+ Users / 51–100 Concurrent)

- **Connection Pooling:** Singleton MongoDB client reused across serverless invocations with bounded `maxPoolSize` (e.g., 10–20 per instance) to stay safely within Atlas connection limits.
- **Bounded Queries:** All list endpoints enforce cursor or page/limit pagination (default `20`, max `100`). Reporting uses pre-indexed aggregation pipelines with mandatory date/org filters.
- **Heartbeat Throttling:** Video progress heartbeats fire every `15–30 seconds` (and on pause/ended/visibility-change), keeping write load under ~4–7 writes/sec at 100 concurrent video watchers.
- **Migrations & Seeding:** Versioned TypeScript migration scripts (`scripts/migrate.ts`) with `--dry-run` support, idempotent index creation, and a separate `TEST ONLY` seed script (`scripts/seed-test.ts`) that refuses to run when `NODE_ENV=production` or `ALLOW_TEST_SEED !== 'true'`.
