# SENU Training Academy — Production Release, Backup & Operations Runbook

**Status:** DRAFT — Production Go-Live Remains **BLOCKED** Until Separate Final Written Owner Approval

---

## 1. Environment Separation (Mandatory)

| Environment | Purpose | Database | Storage | Email | Domain |
|---|---|---|---|---|---|
| **Development** | Local engineering | Local / Atlas Dev | `dev_local` (private folder) | `dev_mock` | `http://localhost:3000` |
| **Preview / UAT** | Private owner UAT | Dedicated Atlas Preview DB | Approved private preview bucket | Test mailbox / verified test sender | Isolated preview URL (auth-protected) |
| **Production** | Live Senu staff & partners | Dedicated Atlas Prod DB (least-privilege user) | Approved private Prod bucket (R2/S3) | Verified `senutours.lk` sender (SPF/DKIM/DMARC) | `academy.senutours.lk` (TLS/HTTPS) |

> **Hard Rule:** Never connect any LMS environment to Senu's existing booking/ERP database, and never commit real credentials to Git or chat.

---

## 2. Pre-Launch Blocking Gates (Must ALL Be Cleared Before Production)

1. Written owner approval of Gate 03 + completed `docs/UAT_CHECKLIST.md`.
2. Commercial hosting approved (`DEC-05`: Vercel Pro or company VPS/Docker).
3. Production MongoDB Atlas cluster & automated backup policy approved (`DEC-06`, `DEC-09`).
4. Production private object storage approved & malware/quarantine policy signed (`DEC-04`).
5. Verified sender email domain (`SPF`, `DKIM`, `DMARC` on `senutours.lk`) tested (`DEC-02`).
6. Official brand assets, certificate template, and approved trilingual training content loaded (`DEC-01`, `DEC-03`, `DEC-10`).
7. Exact data retention periods confirmed (`DEC-08`); auto-purge remains disabled until approved.
8. Live backup & isolated restore drill verified against the real production-equivalent Atlas cluster & object storage.

---

## 3. Production Deployment & DNS Cutover Steps (Only After Final Written Authorization)

1. Provision dedicated production MongoDB Atlas cluster (Singapore `ap-southeast-1` or Mumbai `ap-south-1`), create least-privilege DB user scoped strictly to `senu_lms_prod`.
2. Configure production environment variables in hosting dashboard (from `.env.example`; generate fresh 32-byte hex `PII_ENCRYPTION_KEY`, `NIC_INDEX_KEY`, and `INTERNAL_CRON_SECRET`; ensure `ALLOW_TEST_SEED=false` and `DEV_PREVIEW_BYPASS_AUTH` unset).
3. Run `npm run db:migrate:dry-run` → `npm run db:migrate` against `senu_lms_prod`.
4. Run one-time `npm run bootstrap:super-admin` locally against `senu_lms_prod` using operator-supplied credentials (never stored in files or chat).
5. Deploy release commit from `main` (after merging approved `phase-03/operations-release`), verify `GET /api/health` returns `200 OK`.
6. Configure scheduled job calling `POST https://academy.senutours.lk/api/internal/jobs/reminders` with `x-cron-secret: <INTERNAL_CRON_SECRET>`.
7. Point DNS `CNAME` / `A` record for `academy.senutours.lk` only (never modify root `senutours.lk` website, MX, or ERP records) and verify HTTPS certificate.

---

## 4. Backup, Restore & Rollback Procedure

- **Proposed Target (Pending Owner Confirmation `DEC-09`):** Daily automated MongoDB snapshots + private storage versioning; RPO ≤ 24h, RTO ≤ 4h.
- **Restore Drill:** Restore snapshot into a **separate test database**, run integrity verification (collection counts, AES-256-GCM PII decryption check, audit hash-chain verification) before touching production.
- **Instant Application Rollback:** Re-promote previous verified deployment in Vercel/host dashboard (`< 2 minutes`). Database schema changes are additive/backward-compatible; never run destructive migrations without an approved snapshot.
