# SENU Training Academy — 3-Phase Implementation Plan

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)  
**Note:** Effort estimates below are engineering effort bands only (not financial quotes or cost commitments). No paid services or deployments will be initiated without explicit owner approval.

---

## 1. Branching, Checkpoint & Gate Discipline

- **Gate 0 (Current):** Planning & Requirements Freeze. STOP until owner approves `docs/*`.
- **Per-Phase Branching:** Each development prompt runs on a dedicated Git branch (`phase-01/core-platform`, `phase-02/training-assessment`, `phase-03/operations-release`), preserving prior commits.
- **Pre-Phase Check:** Before coding each phase, confirm impacted files, schema changes, risks, tests, and any unresolved blocking decisions.
- **Gate Verification:** Every phase ends with lint, TypeScript check, build, automated tests, defect log, migration/rollback notes, and a proposed checkpoint commit — then **STOP** for explicit owner approval before starting the next phase.

---

## 2. Phase Breakdown (Exactly 3 Approved Phases)

### Phase 01 — Core Platform (`Development Prompt 01`)
**Branch:** `phase-01/core-platform`  
**Estimated Engineering Effort:** Medium–Large (Foundation & Security Core)  
**Key Dependencies:** Gate 0 approval, `DEC-06` (Dev DB setup), `DEC-07` (Username convention & extra fields), `DEC-11` (Baseline confirmation).

| Workstream | Deliverables |
|---|---|
| **1.1 Repository & Tooling Foundation** | Initialize Next.js 16.5.x (App Router, TypeScript), Tailwind CSS, shadcn/ui, Zod, ESLint, Prettier, Vitest, Playwright, `.env.example`, CI checks, and migration/seed script runner (`--dry-run` + `TEST ONLY` guard). |
| **1.2 UI Shell & Tri-Language Framework** | Mobile-first responsive shell (placeholder blue/green Senu theme), `next-intl` setup for `en`, `si`, `ta`, locale switcher, Noto Sans / Sinhala / Tamil typography, loading/empty/error states. |
| **1.3 Database, Security & Audit Core** | MongoDB connection pooling, core schemas & unique indexes, Argon2id/scrypt password hashing, opaque DB-backed sessions with idle timeout & immediate revocation, AES-256-GCM PII encryption + HMAC NIC blind index, rate limiting, security headers/CSP, append-only hash-chained `auditLogs`. |
| **1.4 Registration & Account Lifecycle** | Public self-registration (exact 8 personal fields + requested type + private profile photo upload via local dev storage adapter), duplicate email/NIC checks, Admin approval/rejection queue, atomic `LMS ID` + username generation, single-use expiring email setup link (dev mock mailbox), email/username login, password reset, suspend/reactivate. |
| **1.5 RBAC, Organization & Delegation** | Server-side deny-by-default RBAC & scope guard, Admin CRUD for Departments, Designations, Employee Levels, Teams, Partner Groups, Batches; Supervisor scope assignment & temporary delegation (start/end/reason/audit). |
| **1.6 Course Shell CRUD & Role Dashboards** | Learning Path → Course → Module → Lesson CRUD (multilingual fields, draft/publish/archive, versioning shell) and role-appropriate dashboard shells (Learner, Supervisor, Management, Admin). |

**Gate 01 Exit Criteria:** Owner verifies registration → approval → password setup → email/username login, suspension revocation, RBAC negative tests, org & delegation management, course shell CRUD, and `en/si/ta` UI switching.

---

### Phase 02 — Training and Assessment (`Development Prompt 02`)
**Branch:** `phase-02/training-assessment`  
**Estimated Engineering Effort:** Large (Core LMS Engine & 4-Gate Workflow)  
**Key Dependencies:** Gate 01 approval, `DEC-01` (Branding/certificate template or approved placeholder), `DEC-03` (YouTube test video & limitations sign-off), `DEC-04` (Storage adapter plan).

| Workstream | Deliverables |
|---|---|
| **2.1 Assignments & Learning Paths** | Rule-based automatic assignment (`Dept + Designation + Level + PartnerGroup + Batch`), idempotent re-evaluation on user profile change (preserving completed history), authorized manual assignment with rationale, prerequisite enforcement. |
| **2.2 Multilingual Lessons & Private Materials** | Lesson viewer for PDFs, Word docs, images (via authenticated private file endpoint), and unlisted YouTube embeds; missing-translation indicators; configurable Partner Programme live class language setting. |
| **2.3 YouTube Tracking PoC & Learning Engine** | Official YouTube IFrame Player API PoC + server-side interval coalescing (`[start, end]`), 90% distinct coverage calculation, resume position, replay history, active playback time, anti-skip/overlap validation. |
| **2.4 MCQ Assessment Engine** | Versioned question bank CRUD, randomized question draw, server-authoritative timer & scoring, attempt limits, Admin extra-attempt grant with rationale & audit log, strict answer-key isolation from client. |
| **2.5 Practical Assessment Workflow** | Configurable practical rubric/checklist, learner evidence upload (private storage), scoped Supervisor evaluation (criterion scores, grade, comments, pass/fail, reassessment loop). |
| **2.6 Gate 4 Final Approval & Certificates** | Server-authoritative 4-gate completion check, scoped Supervisor (or active delegate) final approval/rejection with audit trail, immutable completion snapshot, automatic idempotent multilingual PDF certificate issuance (verified Sinhala/Tamil font shaping) with unique Certificate ID. |

**Gate 02 Exit Criteria:** Owner verifies end-to-end learner journey (auto-assignment → 90% video → MCQ pass → practical pass → supervisor approval → multilingual PDF certificate) and explicitly acknowledges YouTube tracking limitations.

---

### Phase 03 — Operations and Release (`Development Prompt 03`)
**Branch:** `phase-03/operations-release`  
**Estimated Engineering Effort:** Medium–Large (Notifications, Analytics, Hardening & Readiness)  
**Key Dependencies:** Gate 02 approval, `DEC-02` (Email provider), `DEC-04` (Prod storage), `DEC-05` (Commercial hosting), `DEC-06` (Prod DB tier), `DEC-08` (Retention periods), `DEC-09` (RPO/RTO & load targets), `DEC-10` (Official UAT content).

| Workstream | Deliverables |
|---|---|
| **3.1 Calendar, Scheduler & Notifications** | Training calendar & scheduled live sessions (authorized link only), durable notification outbox with idempotency/retries/failure view, scheduled jobs for upcoming/overdue reminders & Supervisor/Admin escalations, in-app + verified email delivery. |
| **3.2 Management Analytics & Exports** | Management dashboard & reports (funnel counts, department/designation/level/partner/batch breakdowns, exam stats, time spent, retraining needs, controlled learner ranking, individual history), documented formulas/denominators, permission-checked PDF & Excel (`.xlsx`) exports with Sinhala/Tamil font support. |
| **3.3 Retention, Archive & Holds** | Configurable retention schedules per category, archive queue, legal/audit hold toggles, two-step approved deletion preserving anonymized audit records. |
| **3.4 Security Hardening & Performance** | Security audit checklist, dependency/secret scan, rate-limit tuning, k6 load testing (51–100 concurrent users on synthetic data in isolated preview environment), bottleneck remediation. |
| **3.5 Backup/Restore, QA/UAT & Preview Handover** | Documented backup & restore runbook, verified restore test into an isolated test DB + storage scope with evidence, full UAT sign-off package, preview deployment verification, rollback plan, and operations handover docs. |

**Gate 03 Exit Criteria:** Owner reviews all test evidence, load test results, backup/restore evidence, and preview environment to approve release readiness.  
**Separate Production Go-Live Gate:** DNS cutover (`academy.senutours.lk`), production email activation, and live user onboarding happen **only** after separate final written authorization.
