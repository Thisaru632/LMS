# SENU Training Academy — Security, Privacy & Data Governance

**Document Status:** DRAFT — Proposed for Owner Approval (Gate 0)  
**Note:** This document defines practical security and privacy controls for company acceptance. It does **not** claim formal legal or regulatory compliance certification (e.g., ISO 27001 / PDPA legal sign-off remains a company governance decision).

---

## 1. Threat Model Summary (STRIDE-Aligned)

| Threat | Target | Mitigation |
|---|---|---|
| **Spoofing / Credential Stuffing** | Login, Password Setup/Reset | Argon2id/scrypt salted hashing, IP + account rate limiting, generic login error messages (anti-enumeration), single-use hashed expiring tokens (`SHA-256` stored, raw token emailed only once). |
| **Privilege Escalation** | Registration, RBAC, Admin APIs | Server-side deny-by-default authorization; ignore client-supplied role/scope claims; applicant `requestedUserType` grants zero permissions; Admin permissions scoped explicitly. |
| **IDOR / Cross-Learner Data Leak** | Enrollments, Exams, Certificates, Files | Every query enforces ownership or scoped intersection (`actor.userId` or `actor.scopes + activeDelegations`); never trust guessed IDs; private files served via authenticated route / short-lived signed URLs. |
| **Tampering / Exam & Video Cheating** | MCQ Exams, Video Progress, Gate 4 | Server-authoritative exam timer & scoring; answer keys never sent to client; server-side video interval coalescing & delta sanity checks; 4-gate completion verified server-side. *(YouTube client-signal limitations disclosed.)* |
| **Information Disclosure (PII)** | NIC, DOB, Address, Photos, Logs, Exports | Field-level encryption for highly sensitive PII; masked display in routine views; PII excluded from logs, error traces, and standard management exports; strict CSP and security headers. |
| **NoSQL Injection & XSS** | API Inputs, Search, Rich Text | Zod schema validation rejecting `$`-prefixed keys and unexpected types; parameterized queries; React auto-escaping; strict Content-Security-Policy (CSP); safe redirect allowlist. |
| **Malicious File Uploads** | Profile Photos, Practical Evidence, Course Docs | Strict allowlist of extensions + server-side MIME/magic-byte verification, max size caps, randomized storage keys (never user filenames), private bucket, `Content-Disposition: attachment` / `X-Content-Type-Options: nosniff`, malware/quarantine workflow. |
| **Repudiation** | Approvals, Score Overrides, Role Changes | Append-only hash-chained `auditLogs` capturing actor, role, timestamp, resource, reason, and delegation reference. |

---

## 2. Authentication & Session Security Controls

- **Transport:** HTTPS enforced in production (`Strict-Transport-Security` header).
- **Password Policy:** Minimum 10–12 characters, complexity/breached-password guidance, hashed with **Argon2id** (or Node `crypto.scrypt` with high cost factor if native bindings conflict with serverless runtime).
- **Session Cookies:** Opaque 256-bit random session token (stored hashed in MongoDB `sessions`), cookie flags: `HttpOnly`, `Secure` (in production), `SameSite=Lax`, `Path=/`.
- **Session Rotation & Revocation:** New session ID issued on login and privilege/password change. Configurable idle timeout (default proposal: 30 minutes idle, 12 hours absolute). Account suspension immediately increments `sessionVersion` and deletes all active sessions.
- **CSRF Protection:** `SameSite=Lax` cookies + Origin/Referer verification on state-changing Route Handlers (plus Next.js built-in Server Action CSRF checks).
- **MFA / OTP Scope Note:** Mandatory OTP/2FA is **not** in initial v1.0 scope. **Recommendation:** Enable optional/enforced TOTP MFA for `Super Admin` and `Admin` accounts as a separately approved post-v1 security enhancement (`DEC-07`).

---

## 3. PII Protection, Encryption & Key Management

- **Data Minimization:** Registration collects **only** the 8 approved personal fields (`fullName`, `nic`, `dob`, `profilePhoto`, `mobile`, `whatsapp`, `email`, `residentialAddress`) + `requestedUserType`. Extra role-specific fields are configurable and off by default.
- **Field-Level Encryption (Recommended):**
  - Encrypt `nic`, `dob`, and `residentialAddress` at the application layer using **AES-256-GCM** with a dedicated `PII_ENCRYPTION_KEY` stored in environment secrets (outside Git and DB).
  - Support **practical duplicate NIC checks without plaintext storage** using a keyed **HMAC-SHA256 blind index** (`nicBlindIndex = HMAC(NIC_INDEX_KEY, normalizeNic(nic))`) stored with a unique index.
  - Key rotation design: store `keyVersion` alongside encrypted fields so keys can be rotated offline via a controlled migration script.
- **Masking:** Routine Admin/Supervisor views mask NIC (e.g., `******789V`) and hide residential address/DOB unless the actor has explicit `pii:read` permission (which writes an audit event).
- **Secrets Hygiene:**
  - Zero real user records, passwords, API tokens, or production credentials in AI prompts, Git, screenshots, test fixtures, or logs.
  - Repository includes `.env.example` with safe placeholder values only.
  - Automated secret scanning (GitHub Secret Scanning / gitleaks) and dependency vulnerability checks (`npm audit` / Dependabot) in CI.

---

## 4. Private File Storage & Malware Strategy

- **Never Public:** Profile photos, uploaded training PDFs/Docs, and practical assessment evidence are **never** placed in `/public/` or a public bucket, and large binaries are **never** embedded inside MongoDB learner documents.
- **Validation:** Enforce strict file-type allowlists (e.g., Photos: `JPEG/PNG/WebP` ≤ 2 MB; Evidence/Materials: `PDF/DOCX/JPEG/PNG` ≤ 10 MB), verify magic bytes server-side, strip EXIF metadata from photos where feasible, and store under opaque UUID keys.
- **Malware / Quarantine Strategy:**
  - All newly uploaded files enter `scanStatus: "PENDING"` (or `"UNSCANNED_DEV"` in local development).
  - For production, either integrate a lightweight malware scanning hook (e.g., ClamAV worker or cloud scan API) or enforce a strict quarantine-and-download-as-attachment policy (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, sandboxed viewer) with explicit owner sign-off if a paid AV scanner is deferred (`DEC-04`).

---

## 5. Append-Only Audit Strategy

- **Audited Events:** Registration approve/reject, role/permission change, user suspend/reactivate, username change, supervisor delegation create/revoke, course publish/archive, extra exam attempt grant, practical evaluation, Gate 4 final approval/rejection, certificate issuance, sensitive PII view, report export, and retention archive/deletion.
- **Tamper-Evidence:** Each audit document computes `eventHash = SHA-256(prevEventHash + canonicalPayload)` and the application DB user has no `update`/`delete` code path on `auditLogs`.
- **Honest Limitation:** Application-level append-only + hash chaining provides strong **tamper-evidence**, not absolute cryptographic immutability (a DBA with root Atlas credentials could still modify records unless exported to external WORM storage).

---

## 6. Retention, Archive, Deletion & Backup Strategy

- **Retention & Legal Holds:**
  - Configurable retention periods per record category (e.g., Rejected Registrations, Suspended Learner Profiles, Exam Attempts, Practical Evidence, Audit Logs) — **zero automatic deletion** until Senu Cabs & Tours confirms exact retention periods (`DEC-08`).
  - Deletion requires a two-step review/approval workflow and is blocked if a `legalHold` or `auditHold` flag is active.
  - When PII is deleted after retention expiry, an anonymized audit record of the deletion is retained without preserving the deleted PII.
- **Backups & Restore Verification:**
  - Target RPO/RTO and backup schedule must be approved by the owner (`DEC-09`).
  - **Free-Tier Honesty:** MongoDB Atlas M0 Free does **not** include automated continuous/PITR backups. If M0 is used in pilot, scheduled encrypted `mongodump` backups to a separate private storage location must be configured and tested; for production reliability, an Atlas paid tier with automated backups is recommended.
  - Before go-live, a full restore test into an **isolated test database and storage scope** must be executed and documented with evidence.
