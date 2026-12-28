# SENU Training Academy — Decisions Log (Confirmed & Pending Owner Approval)

**Document Status:** DRAFT — Pending Owner Review (Gate 0)

---

## 1. Confirmed Decisions (Locked Baseline)

| ID | Topic | Confirmed Decision |
|---|---|---|
| `CONF-01` | Product & Domain | **SENU Training Academy** for **Senu Cabs & Tours**; target production domain `academy.senutours.lk` (preview URL first; no DNS changes until final written approval). |
| `CONF-02` | Standalone Scope | Standalone LMS; **no ERP integration** and **never connect** to Senu's existing booking/ERP database. |
| `CONF-03` | Tech Stack | Next.js (App Router, TypeScript, Active LTS v16.5.x), Tailwind CSS, shadcn/ui, MongoDB Atlas (dedicated DB), GitHub, Vercel planned. |
| `CONF-04` | Initial & Future Groups | Initial: **Call Center** employees & **Partner Programme Booking Coordinators**. Extensible by config to Operations/Dispatch, Finance, HR, Drivers, etc. |
| `CONF-05` | Registration & Auth | Self-registration with 8 mandatory fields + requested type → Admin approval → single-use expiring email password-setup link → Active. Login via email or case-insensitive username + password. |
| `CONF-06` | Two-ID Strategy | Auto-generated immutable atomic **LMS ID** + optional separate existing **Employee ID / Partner ID**. |
| `CONF-07` | Tri-Language Rollout | Full Sinhala (`si`), English (`en`), and Tamil (`ta`) UI/content framework from initial release; company supplies approved translations & content. |
| `CONF-08` | 4 Completion Gates | Course completes ONLY when: (1) required videos ≥ 90% distinct coverage, (2) MCQ passed, (3) practical passed, (4) scoped supervisor final approval. |
| `CONF-09` | Assessment Rules | Per-course pass mark, time limit, attempt limit; server-authoritative grading; Admin grants extra attempts with rationale. Excludes proctoring, negative marking, option shuffling. |
| `CONF-10` | Notifications | In-app and email only (no SMS/WhatsApp). |
| `CONF-11` | Account Exit & Retention | Suspend on exit (revoke sessions immediately, preserve history); configurable retention/archive/approved deletion with legal/audit holds. |
| `CONF-12` | Capacity Baseline | > 250 registered users (no hard cap), load-tested for 51–100 concurrent users. Time zone `Asia/Colombo` (stored UTC). |
| `CONF-13` | Budget Control | Prefer free tiers where compliant; zero paid subscriptions, upgrades, or billed resources without explicit owner approval. |

---

## 2. Open Decisions Requiring Owner Approval (Tracked Dependencies)

Development uses safe placeholders/adapters where possible so Gate 01 can proceed once Gate 0 is approved, **but production go-live and affected features are gated on the decisions below**:

| ID | Decision Required | Proposed Default / Options | Impact & When Needed | Owner |
|---|---|---|---|---|
| `DEC-01` | **Official Logo, Brand Colors & Certificate Template** | Placeholder blue/green theme & draft certificate layout in Dev. Owner supplies SVG/PNG logo, hex colors, and certificate wording/signatures. | Needed before **Gate 02 / UAT** (Certificates & UI sign-off). | Senu Owner |
| `DEC-02` | **Transactional Email Provider & Verified Sender** | Dev uses mock/Mailpit. Options for Prod: (A) Senu's existing Google Workspace/M365 SMTP (`academy@senutours.lk`), (B) **Resend Free** (3,000/mo, **100/day hard cap** — may throttle onboarding bursts), (C) **Brevo Free** (300/day, includes Brevo branding), (D) Paid tier / AWS SES. | Needed before **Gate 03 / Preview Email Testing**. | Senu Owner / IT |
| `DEC-03` | **Official YouTube Channel & Unlisted Content** | Dev uses a synthetic unlisted test video for Phase 2 PoC. Owner confirms company YouTube channel URL and approves video playback limitations (unlisted URLs are not private; client signals can be spoofed). | Needed before **Gate 02 (YouTube PoC)** & UAT. | Senu Owner |
| `DEC-04` | **Private File Storage Provider & Malware Policy** | Dev uses local private folder adapter (blocked from production). Recommended Prod: **Cloudflare R2** (10 GB free, $0 egress, private buckets; *note: requires card on file to enable*) or AWS S3. Also confirm malware scan vs. strict attachment-quarantine policy. | Needed before **Preview / Production** (blocks prod file uploads). | Senu Owner |
| `DEC-05` | **Production Hosting & Commercial ToS Compliance** | **Verified Finding:** Vercel Hobby is **non-commercial only** (per Vercel ToS) and limits Cron Jobs to **1x/day**. Options: (A) **Vercel Pro** (paid, commercial-compliant), (B) Company-owned VPS/Docker host (e.g., Singapore region). | Needed before **Production Go-Live** (preview can be evaluated separately under ToS review). | Senu Owner |
| `DEC-06` | **MongoDB Atlas Tier & Hosting Region** | **Verified Finding:** Atlas M0 Free (512 MB, shared CPU, **no automated continuous backups**) is fine for Dev/Preview. Recommended region: **Singapore (`ap-southeast-1`)** or **Mumbai (`ap-south-1`)** for low Sri Lanka latency. Evaluate Atlas Flex/M10 for production load & automated backups. | Needed before **Phase 1 (Dev DB)** and **Gate 03 (Prod DB)**. | Senu Owner |
| `DEC-07` | **Username Convention, Extra Fields & Privileged Account Setup** | Proposed default username: auto-generated from LMS ID (e.g., `lms000123`), Admin-editable. Confirm any extra role-specific fields (e.g., Partner Agency Name) and offline bootstrap process for initial Super Admin (no secrets in chat). Recommend optional Admin MFA as Phase 4 enhancement. | Needed before **Gate 01** (Auth & Registration build). | Senu Owner |
| `DEC-08` | **Data Retention Periods & Legal/Audit Holds** | No automatic deletion enabled until confirmed. Owner defines retention years for: Rejected Registrations, Suspended Users, Exam/Practical Records, Audit Logs. | Needed before **Gate 03 / Go-Live**. | Senu Owner / Legal |
| `DEC-09` | **RPO/RTO, Availability & Load Thresholds** | Proposed baseline for 51–100 concurrent users: API p95 < 500 ms (reports < 2 s), error rate < 1%, target RPO ≤ 24h (daily backup) / RTO ≤ 4h. Owner to confirm or adjust. | Needed before **Gate 03 (Load & Restore Tests)**. | Senu Owner |
| `DEC-10` | **Official Trilingual Content & Question Banks** | Dev seeds `TEST ONLY` shells only. Senu supplies approved Sinhala/English/Tamil course materials, SOPs, MCQ banks, practical rubrics, and Partner Programme live class language setting. | Needed before **UAT / Pilot Launch**. | Senu Training Team |
| `DEC-11` | **Workspace Baseline Note** | Inspected `c:\Users\lenovo\Desktop\LMS` — directory is currently **empty** (no existing repo and no separate "revised LMS proposal" file present). Confirm this Master Prompt is the sole baseline or place the revised proposal file in `docs/reference/` if additional details exist. | Needed at **Gate 0 Approval**. | Senu Owner |

---

## 3. Key Assumptions

1. Company IT controls DNS for `senutours.lk` and can add SPF/DKIM/DMARC records when email and production domain are approved.
2. Learners have modern mobile or desktop browsers (Chrome, Safari, Edge, Firefox) with internet access to `youtube.com` for embedded training videos.
3. Initial workspace repository will be initialized cleanly in `c:\Users\lenovo\Desktop\LMS` only after Gate 0 approval.
