# SENU Training Academy — Test, Verification & UAT Plan

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)

---

## 1. Testing Strategy & Rules

- **No Unverified Claims:** Every phase report must list exact commands run, pass/fail counts, skipped tests, and blockers. A test is never reported as passed unless actually executed.
- **Test Layers:**
  1. **Static Checks:** `eslint`, `tsc --noEmit`, `next build`, secret scan, `npm audit`.
  2. **Unit Tests (Vitest):** Validation schemas, NIC normalization/blind-index, video interval coalescing, MCQ grading, 4-gate eligibility logic, RBAC scope intersection.
  3. **Integration Tests (Vitest + Isolated Test DB):** Auth flows, atomic LMS ID concurrency, assignment idempotency, exam timer/attempts, outbox idempotency, negative RBAC/IDOR checks.
  4. **End-to-End & UI Tests (Playwright):** Full user journeys across desktop & mobile viewports, keyboard navigation, and `en` / `si` / `ta` locale switching.
  5. **Load & Performance Tests (k6):** Isolated preview/staging environment with synthetic data only (never against production or unapproved external services).
  6. **Backup & Restore Verification:** Live restore into a separate test MongoDB database and storage scope.

---

## 2. Traceable Acceptance Matrix (Positive & Negative Cases)

| Test ID | Req IDs | Scenario | Type | Expected Result |
|---|---|---|---|---|
| `TC-REG-01` | `REQ-REG-01..04` | Valid self-registration (8 fields + photo + `Partner Coordinator`) → Admin approves & assigns org/batch | Positive | Pending record created; Admin approval generates unique atomic `LMS ID` & username; single-use setup link emailed; user activates password and logs in. |
| `TC-REG-02` | `REQ-REG-03` | Duplicate email or duplicate NIC submitted in registration | Negative | Rejected with safe validation error; existing user is never merged or overwritten. |
| `TC-REG-03` | `REQ-REG-02` | Applicant tampers payload with `role: "ADMIN"` | Negative | Server strips/rejects role field; applicant remains `PendingApproval` with zero access. |
| `TC-AUTH-01` | `REQ-AUTH-02` | Active user logs in with email, then logs out and logs in with case-insensitive username | Positive | Both succeed; HttpOnly Secure session cookie issued; idle timeout tracked. |
| `TC-AUTH-02` | `REQ-AUTH-03,05` | Pending, Rejected, or Suspended user attempts login; active user is suspended mid-session | Negative | Login denied; active user's next API call fails immediately with `401` (`sessionVersion` invalidated). |
| `TC-AUTH-03` | `REQ-AUTH-01,04` | Reuse an already-used or expired password setup/reset token | Negative | Rejected (`400/410`); password unchanged. |
| `TC-AUTH-04` | `REQ-REG-04` | 20 concurrent Admin approvals fire simultaneously | Concurrency | Zero duplicate `LMS ID`s or usernames; atomic counter guarantees uniqueness. |
| `TC-RBAC-01` | `REQ-ORG-03` | Supervisor evaluates learner in assigned department and learner under active delegation | Positive | Succeeds; delegation ID recorded in evaluation and audit log. |
| `TC-RBAC-02` | `REQ-ORG-03` | Supervisor attempts access to unassigned partner group or expired delegation | Negative | Denied (`403 Forbidden`); logged in `auditLogs`. |
| `TC-RBAC-03` | `REQ-SEC` | Learner A requests Learner B's enrollment, exam attempt, certificate, or private file ID | Negative | Denied (`403`/`404`); zero PII or data leaked. |
| `TC-RBAC-04` | `REQ-SEC` | Management/Report Viewer sends `POST/PATCH/DELETE` to courses or users | Negative | Denied (`403 Forbidden`). |
| `TC-ASN-01` | `REQ-ASN-01..02` | User changes Department/Level; auto-assignment re-evaluates | Positive | New courses assigned idempotently; previously completed courses & certificates preserved intact. |
| `TC-VID-01` | `REQ-VID-01..02` | Learner watches 90%+ distinct segments of required YouTube lesson across 2 sessions | Positive | Resume position works; merged intervals reach ≥ 90%; Gate 1 turns green. |
| `TC-VID-02` | `REQ-VID-02` | Learner jumps directly from `0:05` to `9:55` or replays first 2 minutes 5 times | Negative | Server interval coalescing prevents skip credit & overlap double-counting; Gate 1 stays incomplete. |
| `TC-MCQ-01` | `REQ-MCQ-01..02` | Learner completes timed randomized MCQ above pass mark | Positive | Server scores attempt accurately; Gate 2 passes; attempt history stored against exact `assessmentVersionId`. |
| `TC-MCQ-02` | `REQ-MCQ-02..03` | Learner submits after server `expiresAt` or exceeds max attempts; inspects network payload | Negative | Late/excess submission rejected; answer keys never present in client responses; only Admin extra-attempt grant unlocks retry. |
| `TC-PRC-01` | `REQ-PRC-01..02` | Learner uploads practical evidence (PDF/JPG); scoped Supervisor grades rubric Pass/Fail | Positive | File validated (MIME/magic bytes/size) & stored privately; reassessment history preserved if failed then re-submitted. |
| `TC-PRC-02` | `REQ-SEC` | Learner uploads `.exe` renamed to `.pdf` or oversized file (> limit) | Negative | Rejected by server magic-byte & size validation; nothing persisted. |
| `TC-CMP-01` | `REQ-CMP-01`, `REQ-CRT-01` | Learner satisfies Gates 1–3; scoped Supervisor approves Gate 4 | Positive | Course marks `Completed` with immutable snapshot; single unique multilingual PDF certificate auto-issued. |
| `TC-CMP-02` | `REQ-CMP-01` | Supervisor attempts Gate 4 approval when Video is 88% or MCQ not passed | Negative | Server blocks completion (`400`); no certificate issued. |
| `TC-CRT-02` | `REQ-CRT-01` | Concurrent double-click on Gate 4 approval | Concurrency | Idempotency/unique index on `certificates.enrollmentId` ensures only 1 certificate is ever created. |
| `TC-NTF-01` | `REQ-NTF-02..03` | Overdue reminder job runs twice for same day | Idempotency | `notificationOutbox.idempotencyKey` prevents duplicate emails/in-app alerts. |
| `TC-RPT-01` | `REQ-RPT-01..02` | Management exports scoped PDF and Excel reports | Positive | Only permitted org scope included; PII masked/excluded; Sinhala/Tamil names render properly; export audited. |
| `TC-I18N-01` | `REQ-I18N` | Switch UI between `en`, `si`, `ta` across mobile (`375px`) and desktop (`1280px`) | Positive | Zero untranslated keys, no broken Sinhala/Tamil diacritics, missing-content banner shown when localized course text absent. |
| `TC-A11Y-01` | `REQ-UX` | Complete login, course navigation, and MCQ exam using keyboard only | Positive | Logical tab order, visible focus rings, screen-reader form errors, contrast ≥ 4.5:1. |

---

## 3. Load & Performance Test Plan (Phase 03)

- **Environment:** Dedicated isolated preview/staging app + test MongoDB Atlas cluster (never production).
- **Dataset:** 300+ synthetic `TEST ONLY` users across Call Center & Partner Programme, 10 synthetic courses, 1,500+ enrollments.
- **Concurrency Target:** Ramp 20 → 51 → **100 concurrent virtual users** over 15 minutes using **k6**.
- **Representative Workflow Mix:**
  - 15% Login & dashboard load
  - 35% Course browsing & lesson reads
  - 30% Video progress heartbeat writes (every 15–30s)
  - 15% MCQ exam start & submission
  - 5% Supervisor queue & Management report queries
- **Proposed Thresholds (Pending Owner Confirmation `DEC-09`):**
  - Standard API p95 latency < `500 ms`
  - Analytics/Report endpoints p95 latency < `2,000 ms`
  - HTTP 5xx error rate < `1%`
  - Zero MongoDB connection pool exhaustion or data corruption.

---

## 4. Backup, Restore & UAT Acceptance Plan (Phase 03)

- **Restore Drill:** Export backup from test DB + private storage → restore into a **separate clean test DB and bucket** → verify record counts, encrypted PII decryption, file downloads, and audit hash chain integrity → record actual restore time vs. RTO.
- **Owner UAT Sign-Off:** Senu stakeholders test real-world scenarios using pilot Call Center & Partner Programme accounts in preview before authorizing production go-live and DNS cutover to `academy.senutours.lk`.
