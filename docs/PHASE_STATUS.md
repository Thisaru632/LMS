# SENU Training Academy — Phase Status & Approval Gate Tracker

**Last Updated:** 2026-12-28  
**Current Stage:** **Gate 02 — Phase 02 Training & Assessment Complete (STOPPED — Awaiting Owner Approval)**

---

## 1. Phase Gate Status

| Gate / Phase | Branch | Status | Checkpoint Commit | Owner Sign-Off |
|---|---|---|---|---|
| **Gate 0 — Master Planning** | `main` | Approved | `eefdae2` | Approved |
| **Phase 01 — Core Platform** | `phase-01/core-platform` | Approved | `dd636aa` | Approved |
| **Phase 02 — Training & Assessment** | `phase-02/training-assessment` | **Ready for Gate 02 Approval** | *(See latest commit on `phase-02/training-assessment`)* | Pending |
| **Phase 03 — Operations & Release** | `phase-03/operations-release` | Not Started (Blocked on Gate 02) | — | Pending |
| **Production Go-Live** | `main` | Not Started (Separate Final Approval) | — | Pending |

---

## 2. Gate 02 Verification Summary

- Detailed reports: `docs/PHASE_02_REPORT.md`, `docs/YOUTUBE_TRACKING_POC.md`
- `npm run typecheck`: **PASSED** (`exit 0`)
- `npm run lint`: **PASSED** (`exit 0`)
- `npm test`: **PASSED** (`4/4 files, 15/15 tests` — zero Phase 01 regressions)
- `npm run build`: **PASSED** (`exit 0`)

---

## 3. Open Owner Decisions Needed Before Phase 03 / Production Go-Live

- `DEC-01`: Official Senu logo, brand colors, certificate wording, and Sinhala/Tamil PDF font verification
- `DEC-02`: Verified production email provider/sender (`senutours.lk`)
- `DEC-03`: Official unlisted YouTube channel video links & acceptance of YouTube tracking caveats
- `DEC-04`: Production private file storage provider (Cloudflare R2 vs. S3) & malware policy
- `DEC-05`: Commercial production hosting (Vercel Pro vs. VPS/Docker — Vercel Hobby is non-commercial)
- `DEC-06`: Dedicated MongoDB Atlas region & production tier (backups/load)
- `DEC-08` / `DEC-09` / `DEC-10`: Retention periods, RPO/RTO/load thresholds, and official trilingual training materials
