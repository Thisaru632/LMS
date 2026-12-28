# SENU Training Academy — Project Specification

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)  
**Product Name:** SENU Training Academy  
**Company:** Senu Cabs & Tours  
**Planned Production Domain:** `academy.senutours.lk` (isolated preview URL first; no DNS changes until final written approval)  
**Baseline Version:** v1.0 (Planning Freeze)

---

## 1. Executive Summary & Business Objective

SENU Training Academy is a standalone, modular, production-ready Learning Management System (LMS) for **Senu Cabs & Tours**. It launches initially for two user groups:
1. **Call Center** internal employees
2. **Partner Programme Booking Coordinators**

The platform is architected so additional departments and partner categories (e.g., Operations/Dispatch, Finance, HR, Drivers, or new partner tiers) can be added purely through Admin configuration without code rewrites.

This system is **strictly standalone** and does **not** integrate with Senu's existing booking/ERP system or database. All business content, SOPs, rates, translations, and exam banks will be supplied and approved by Senu Cabs & Tours; development uses clearly labeled `TEST ONLY` synthetic placeholders.

---

## 2. Confirmed Platform & Operational Constraints

| Constraint | Confirmed Requirement |
|---|---|
| **Stack** | Next.js (App Router, Active LTS v16.5.x), TypeScript, Tailwind CSS, shadcn/ui |
| **Database** | Dedicated MongoDB Atlas LMS database with isolated credentials (never connected to ERP DB) |
| **Version Control & Hosting** | GitHub (company-owned); Vercel planned for hosting (free-tier commercial-use limits flagged in `docs/DECISIONS.md`) |
| **Capacity Baseline** | > 250 registered users (no hard cap at 250); load-tested for 51–100 concurrent users on representative workflows |
| **Time Zone** | `Asia/Colombo` (UTC+05:30); all timestamps stored in UTC and displayed in the user's locale |
| **Languages** | Sinhala (`si`), English (`en`), and Tamil (`ta`) from initial release |
| **Ownership** | All source code, repo, DB, accounts, secrets, docs, and data remain under Senu Cabs & Tours ownership |
| **Cost Control** | Prefer free tiers where technically and legally compliant; zero paid subscriptions/resources without explicit owner approval |

---

## 3. Actors & Roles

Roles are strictly separated from granular permissions and organizational scopes (see `docs/RBAC_MATRIX.md`).

| Actor / Role | Primary Responsibility | Default Scope |
|---|---|---|
| **Applicant (Unauthenticated)** | Submits self-registration with 8 mandatory personal fields and requested user type (`Employee` or `Partner Coordinator`). Cannot access any protected route. | Public registration only |
| **Employee** | Completes assigned courses, watches required videos, takes MCQ exams, submits practical evidence, views own calendar, notifications, and certificates. | Own records only |
| **Partner Coordinator** | Same learner capabilities as Employee, scoped to Partner Programme learning paths, batches, and partner group assignments. | Own records only |
| **Supervisor / Trainer** | Reviews practical submissions, records rubric evaluations/feedback, grants or rejects final course completion approval, views overdue escalations for assigned learners. | Assigned departments, teams, partner groups, or active temporary delegations only |
| **Management / Report Viewer** | Views permitted dashboards, KPIs, completion/exam reports, and executes scoped PDF/Excel exports. Read-only by default. | Permitted organizational units (read-only) |
| **Admin** | Approves/rejects registrations, assigns roles/org scopes/batches, manages courses/assessments/learning paths, grants extra exam attempts (with rationale), views permitted reports. | Granted permission set & org scope |
| **Super Admin** | Full organization structure configuration, user/role/permission administration, supervisor scope & delegation management, audit log review, retention policies, and system-wide settings. | Global |

---

## 4. Traceable Functional Requirements

### 4.1 Organization & Extensibility (`REQ-ORG`)
- **REQ-ORG-01:** Maintain configurable organizational entities: Departments, Job Designations, Employee Levels, Teams, Partner Groups, and Training Batches/Cohorts.
- **REQ-ORG-02:** Support adding future departments (Operations/Dispatch, Finance, HR, Drivers, etc.) and partner groups via Admin UI without code changes.
- **REQ-ORG-03:** Support temporary Supervisor delegation with mandatory `startAt`, `endAt`, `reason`, `delegatedBy`, and immutable audit trail.

### 4.2 Registration, Identity & Account Lifecycle (`REQ-REG`, `REQ-AUTH`)
- **REQ-REG-01:** Self-registration form requires **exact 8 personal fields**:
  1. Full Name
  2. NIC Number (Sri Lankan old 9+V/X and new 12-digit formats validated & normalized)
  3. Date of Birth
  4. Profile Photo (validated type/MIME/signature/size, stored privately)
  5. Mobile Number
  6. WhatsApp Number
  7. Email Address (normalized lowercase)
  8. Residential Address
  - Plus `requestedUserType` (`Employee` or `Partner Coordinator`).
- **REQ-REG-02:** Applicant-selected user type grants **zero** privileges. Admin verifies application and assigns actual role, department, designation, employee level, team/partner group, and batch during approval.
- **REQ-REG-03:** Duplicate detection on normalized email and normalized NIC (using secure blind-index hash where encrypted); never silently merge duplicate people.
- **REQ-REG-04:** On approval, generate an immutable, atomic, concurrency-safe **LMS ID** (e.g., `LMS-000123`, never used as an authorization token) and allow an optional separate existing **Employee ID / Partner ID**.
- **REQ-REG-05:** Username policy (proposed default for approval): system auto-generates a unique case-insensitive username derived from LMS ID; Admin may update it safely with uniqueness check.
- **REQ-REG-06:** Configurable extra role-specific fields without collecting unnecessary PII by default.
- **REQ-AUTH-01:** Account activation via time-limited, single-use, hashed email password-setup link. Account transitions to `Active` only after password creation.
- **REQ-AUTH-02:** Authenticated users sign in using **either email or unique case-insensitive username** + password.
- **REQ-AUTH-03:** Pending, Rejected, or Suspended accounts are strictly blocked from authentication and protected routes.
- **REQ-AUTH-04:** Self-service, single-use, expiring email password reset; strong password policy; secure sessions with configurable idle timeout.
- **REQ-AUTH-05:** Account suspension on staff/partner exit immediately revokes active sessions and blocks new logins while preserving training and audit history; authorized reactivation is supported.
- **REQ-AUTH-06:** Configurable data retention policy per record category supporting archive and authorized deletion after retention period, with review/approval workflow and legal/audit hold safeguards.

### 4.3 Learning & Course Management (`REQ-CRS`, `REQ-ASN`)
- **REQ-CRS-01:** Content hierarchy: `Programme / Learning Path` → `Course` → `Module / Section` → `Lesson`.
- **REQ-CRS-02:** Courses support multilingual metadata/content (`si`, `en`, `ta`), prerequisites, due dates, explicit versioning, variants, lifecycle status (`Draft`, `Published`, `Archived`), per-course MCQ pass mark, attempt limit, time limit, practical rubric, and supervisor gate configuration.
- **REQ-CRS-03:** Supported lesson materials: company-owned/authorized unlisted YouTube links (embedded via official player; LMS does not host video streams), PDFs, Word documents (`.docx`/`.doc`), and images stored privately.
- **REQ-CRS-04:** Immutable historical versioning: publishing a new course/assessment version never alters historical learner attempts, scores, or completed snapshots. Re-training/reassignment on new version is explicitly configured.
- **REQ-ASN-01:** Rule-based automatic course assignment by `Department + Job Designation + Employee Level`, plus optional `Partner Group` and `Batch`.
- **REQ-ASN-02:** Automatic assignment is idempotent. Role/department changes trigger re-evaluation without erasing completed historical records.
- **REQ-ASN-03:** Authorized manual assignment/unassignment with mandatory rationale and audit history.

### 4.4 Completion Gates, Video, MCQ & Practical Assessment (`REQ-VID`, `REQ-MCQ`, `REQ-PRC`, `REQ-CMP`)
- **REQ-CMP-01:** A course transitions to `Completed` **only** when all applicable configured gates are satisfied:
  1. Every required video lesson reaches **≥ 90%** distinct watched coverage.
  2. Learner passes the course MCQ assessment at or above the configured pass mark.
  3. Learner passes the configured practical assessment.
  4. Properly scoped Supervisor/Trainer records final approval.
- **REQ-VID-01:** Track approximate active playback time, merged distinct watched intervals (`[startSec, endSec]`), completion percentage, resume position, replay count/history, and timestamps per learner and lesson version using official YouTube IFrame Player API.
- **REQ-VID-02:** Prevent skipping-to-end credit and overlap double-counting via server-side interval merging and playback-rate/delta sanity checks. Explicitly disclose YouTube unlisted URL and client-signal limitations.
- **REQ-MCQ-01:** Versioned question bank per course, randomized question selection per attempt, configured pass mark, time limit, and max attempts.
- **REQ-MCQ-02:** Server-authoritative timer and grading; answer keys are never transmitted to learner clients.
- **REQ-MCQ-03:** Only authorized Admin may grant extra attempts, with mandatory recorded rationale and audit log.
- **REQ-PRC-01:** Configurable practical checklist/rubric supporting learner evidence uploads (screenshots/documents) and/or live role-play/observation evaluation.
- **REQ-PRC-02:** Scoped Supervisor/Trainer records criterion-level outcomes, mark/grade, comments/feedback, pass/fail, and reassessment history.

### 4.5 Calendar, Notifications, Certificates & Reporting (`REQ-NTF`, `REQ-CRT`, `REQ-RPT`)
- **REQ-NTF-01:** Support self-paced learning, batch-wise schedules, per-course deadlines, training calendar, and scheduled live training sessions (authorized external meeting link only).
- **REQ-NTF-02:** In-app and email notifications only (no SMS/WhatsApp) for assignments, upcoming deadlines, overdue alerts, escalations to Supervisor/Admin, exam results, practical submissions, approvals, completion, and certificates.
- **REQ-NTF-03:** Durable notification outbox with idempotency keys, retry policy, and failure visibility.
- **REQ-CRT-01:** Automatically issue a downloadable multilingual PDF digital certificate upon valid final completion (preventing duplicate issuance for the same enrollment/version).
- **REQ-CRT-02:** Certificate includes full learner name, course title, completion date, grade/score (if configured), unique Certificate ID, and approved Senu branding (placeholder template until branding is approved).
- **REQ-RPT-01:** Management dashboards and reports: enrollment funnel (assigned/not started/started/completed/overdue/pending approval), breakdowns by department/designation/level/partner group/batch, exam pass/fail/attempt metrics, time spent, retraining needs, controlled learner ranking, and individual history.
- **REQ-RPT-02:** Explicit formula definitions and denominators; clearly label LMS activity as distinct from workplace/sales performance. Permission-checked PDF and Excel (`.xlsx`) exports.

---

## 5. Core State Diagrams & Workflows

### 5.1 Registration & Account Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Submitted: Self-Registration (8 fields + requested type)
    Submitted --> PendingApproval: Validation & Duplicate Check Passed
    PendingApproval --> Rejected: Admin Rejects (Reason logged)
    PendingApproval --> ApprovedPendingSetup: Admin Approves & Assigns Role/Org/LMS ID
    ApprovedPendingSetup --> Active: User Sets Password via Single-Use Link
    ApprovedPendingSetup --> ApprovedPendingSetup: Admin Re-sends Expired Setup Link
    Active --> Suspended: Admin/Super Admin Suspends (Sessions Revoked)
    Suspended --> Active: Authorized Reactivation
    Suspended --> Archived: Retention Policy Archive
    Archived --> Deleted: Approved Deletion (No Legal/Audit Hold)
    Rejected --> Archived: Retention Policy Archive
```

### 5.2 Course & Content Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: Admin Creates Course / New Version
    Draft --> Published: Admin Publishes Version (Immutable Snapshot)
    Published --> Draft: Clone to Next Version (v+1)
    Published --> Archived: Admin Archives Course (History Preserved)
    Archived --> Published: Authorized Re-publish
```

### 5.3 Learner Enrollment & 4-Gate Completion Workflow

```mermaid
flowchart TD
    A["Enrollment Created (Auto Rule or Manual)"] --> B["In Progress"]
    B --> G1["Gate 1: Required Videos >= 90% Distinct Coverage"]
    B --> G2["Gate 2: MCQ Assessment >= Course Pass Mark"]
    B --> G3["Gate 3: Practical Assessment Passed by Scoped Supervisor"]
    G1 --> C{"All Required Prerequisite Gates Met?"}
    G2 --> C
    G3 --> C
    C -- No --> B
    C -- Yes --> G4["Gate 4: Pending Final Supervisor Approval"]
    G4 -- "Rejected / Needs Rework" --> B
    G4 -- "Approved (Scoped Supervisor)" --> D["Completed (Immutable Snapshot)"]
    D --> E["Auto-Issue Unique Multilingual Certificate"]
```

---

## 6. Senu-Specific Content Readiness (Test Shells Only)

During development, only clearly marked **`TEST ONLY`** synthetic fixtures and generic course shells will be seeded. Once approved by Senu Cabs & Tours, the platform will support authoring real content covering:
- Company introduction & customer handling standards
- ERP booking demonstrations (instructional media only — no ERP integration)
- Passenger/trip details, vehicle selection, and luggage guidelines
- City / Mountain / Plains rate selection, quotations, and discount rules
- Booking, payment, and complaint SOPs
- Partner Programme Coordinator responsibilities

No Senu rates, discount percentages, SOP rules, exam questions, or official translations will be invented by the development team.

---

## 7. Explicit Non-Goals (Out of Scope for Initial Release)

The following items are **intentionally excluded** from v1.0 (architectural interfaces may be kept clean for future phases, but no implementation will be built):
- Native iOS/Android mobile apps or offline-first mode
- ERP/booking system integration, SSO with ERP, or live sales/booking performance sync
- Video hosting/streaming infrastructure (YouTube unlisted embeds only)
- Video production, professional translation, or copywriting of Senu SOPs/exam banks
- SMS or WhatsApp notification delivery
- External webinar/meeting platform hosting (authorized links only in calendar)
- Public QR-code certificate verification portal or certificate expiry/renewal workflows
- Advanced exam proctoring (webcam/browser lockdown), negative marking, or answer-option shuffling
- Mandatory OTP/2FA/MFA (recommended as a separately reviewed future enhancement for privileged roles)
- Unrelated HR workflows (payroll, leave, attendance, appraisal)
