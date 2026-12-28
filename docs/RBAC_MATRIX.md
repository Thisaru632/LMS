# SENU Training Academy — RBAC & Authorization Matrix

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)

---

## 1. Authorization Model

Authorization is enforced **exclusively on the server** using a 3-part model:
1. **Role:** Coarse identity group (`SUPER_ADMIN`, `ADMIN`, `SUPERVISOR`, `MANAGEMENT`, `EMPLOYEE`, `PARTNER_COORDINATOR`).
2. **Permission (`resource:action`):** Explicit capability granted to a role (or tailored per Admin account). **Deny by default.**
3. **Organizational Scope:** Boundary limiting *which* records an actor may access:
   - `SELF`: Only records where `record.userId === actor.userId`.
   - `ASSIGNED_SCOPE`: Learners in the Supervisor's assigned departments, teams, partner groups, or batches **plus** active non-expired `supervisorDelegations`.
   - `PERMITTED_SCOPE`: Organizational units explicitly granted to an Admin or Management/Report Viewer.
   - `GLOBAL`: Organization-wide (Super Admin only).

> **Critical Rules:**
> - Applicant-selected `requestedUserType` during registration grants **no role and no permissions**.
> - External Employee ID / Partner ID and LMS ID are identifiers only, never authorization claims.
> - Pending, Rejected, and Suspended accounts fail authentication before RBAC evaluation.

---

## 2. Resource × Action × Role Matrix

Legend: `G` = Global, `P` = Permitted Org Scope, `A` = Assigned/Delegated Scope, `S` = Self Only, `—` = Denied.

| Resource | Action | Super Admin | Admin | Supervisor / Trainer | Management / Viewer | Employee / Partner Coord. |
|---|---|---|---|---|---|---|
| **Org Structure** (Depts, Levels, Batches, Partner Groups) | Read | G | P/G | A (Ref) | P (Ref) | S (Own Ref) |
| | Create / Update / Deactivate | G | P (if granted) | — | — | — |
| **Registrations** | Submit (Public) | Public | Public | Public | Public | Public |
| | List / View Pending | G | P (if granted) | — | — | — |
| | Approve / Reject / Assign Role & Org | G | P (if granted) | — | — | — |
| **Users & Profiles** | View Own Profile | S | S | S | S | S |
| | View Other Users (Masked PII) | G | P | A (Basic) | P (Aggregated/No PII) | — |
| | View Sensitive PII (NIC/Address/DOB) | G (Audited) | P (if granted, Audited) | — | — | S |
| | Suspend / Reactivate / Change Username | G | P (if granted) | — | — | — |
| | Assign Roles & Permissions | G | — | — | — | — |
| **Supervisor Scopes & Delegations** | View | G | P | A (Own) | — | — |
| | Create / Revoke Delegation | G | P (if granted) | — | — | — |
| **Courses, Paths, Lessons** | View Published (Assigned) | G | P | A | P | S (Assigned) |
| | Create / Edit Draft / Publish / Archive | G | P (if granted) | — | — | — |
| **Assignment Rules & Enrollments** | Auto-Rule CRUD | G | P (if granted) | — | — | — |
| | Manual Assign (with Rationale) | G | P (if granted) | — | — | — |
| | View Enrollments & Progress | G | P | A | P (Read-Only) | S |
| **Video Progress** | Record Heartbeat / Resume | — | — | — | — | S |
| | View Detailed Watch Stats | G | P | A | P (Aggregated) | S |
| **MCQ Exams** | Manage Question Bank & Answer Keys | G | P (if granted) | — | — | — |
| | Take Exam / View Own Score | — | — | — | — | S |
| | Grant Extra Attempt (with Rationale) | G | P (if granted) | — | — | — |
| **Practical Assessment** | Submit Evidence (Uploads) | — | — | — | — | S |
| | Evaluate Rubric / Feedback / Pass-Fail | G | — | A | — | — |
| **Gate 4 Final Approval** | Approve / Reject Course Completion | G (Audited) | — | A (Audited) | — | — |
| **Certificates** | Download Own Certificate | S | S | S | S | S |
| | View / Download Learner Certificate | G | P | A | P (if granted) | — |
| **Calendar & Live Sessions** | View Scheduled Sessions | G | P | A | P | S (Scoped) |
| | Create / Update Sessions | G | P (if granted) | A (if granted) | — | — |
| **Reports & Exports** | View Dashboards & Run Reports | G | P (if granted) | A (Team) | P (Read-Only) | S (Own) |
| | Export PDF / Excel | G (Audited) | P (if granted, Audited) | A (if granted, Audited) | P (if granted, Audited) | — |
| **Private Files** | Download File Asset | G (Scoped) | P (Scoped) | A (Evidence/Course) | — | S (Own/Course) |
| **Audit Logs** | Read / Export | G | — | — | — | — |
| **Retention & Legal Holds** | Configure / Approve Deletion | G | — | — | — | — |
| **System Settings** | Configure Global Settings | G | — | — | — | — |

---

## 3. Temporary Supervisor Delegation Rules

- Only **Super Admin** (or explicitly permitted **Admin**) can create a delegation from `Supervisor A` to `Supervisor B`.
- Required fields: `fromSupervisorId`, `toSupervisorId`, `scopes` (subset of `Supervisor A`'s scopes), `startAt` (UTC), `endAt` (UTC, must be > `startAt`), and `reason`.
- Delegation automatically becomes active at `startAt` and automatically ceases at `endAt` (or immediately upon `revokedAt`).
- Every practical evaluation or final approval made under delegation stores `delegationId` in the record and audit log.

---

## 4. Negative Access Control Examples (Mandatory Test Cases)

Every negative scenario below must return `401 Unauthorized` or `403 Forbidden` (or `404` where existence leakage is prevented) and **never** leak sensitive fields:

| ID | Negative Scenario | Expected Server Behavior |
|---|---|---|
| `NEG-RBAC-01` | Applicant submits `role: "SUPER_ADMIN"` in registration payload | Server ignores/rejects unknown field; record saved as `PendingApproval` with `requestedUserType` only. |
| `NEG-RBAC-02` | Pending, Rejected, or Suspended user attempts login or reuses old session cookie | Login denied (`403` / generic error); existing session rejected immediately (`401`). |
| `NEG-RBAC-03` | Learner A guesses Learner B's `enrollmentId`, `attemptId`, `certificateId`, or `fileAssetId` | Server checks ownership (`userId === actor.userId`); returns `403`/`404`. |
| `NEG-RBAC-04` | Learner inspects network responses during an active MCQ exam | Response DTO strips `correctOptionId` and explanations until permitted post-submission summary (without leaking answer key). |
| `NEG-RBAC-05` | Supervisor of `Call Center` attempts to approve a `Partner Programme` learner's practical or Gate 4 completion | Scope intersection fails; returns `403 Forbidden` and logs unauthorized attempt. |
| `NEG-RBAC-06` | Supervisor with an **expired** delegation attempts to evaluate a delegated learner | Server checks `now >= startAt && now <= endAt && !revokedAt`; returns `403 Forbidden`. |
| `NEG-RBAC-07` | Management/Report Viewer calls `POST /api/courses` or `PATCH /api/users/:id` | Read-only role lacks write permission; returns `403 Forbidden`. |
| `NEG-RBAC-08` | Admin without `audit:read` or `retention:manage` attempts to access audit logs or delete records | Permission check fails; returns `403 Forbidden`. |
| `NEG-RBAC-09` | Learner tries to mark own course `Completed` or bypass 90% video gate via direct API call | Server recomputes all 4 gates authoritatively; rejects with `400/403`. |
| `NEG-RBAC-10` | Unauthenticated user attempts to access a profile photo or practical evidence URL directly | Private storage has no public bucket; download route requires valid session + asset access check (`401/403`). |
