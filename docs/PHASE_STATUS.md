# SENU Training Academy — Phase Status & Approval Gate Tracker

**Last Updated:** 2026-12-28  
**Current Stage:** **Gate 01 — Phase 01 Core Platform Complete (STOPPED — Awaiting Owner Approval)**

---

## 1. Phase Gate Status

| Gate / Phase | Branch | Status | Checkpoint Commit | Owner Sign-Off |
|---|---|---|---|---|
| **Gate 0 — Master Planning** | `main` | Approved | `eefdae2` | Approved |
| **Phase 01 — Core Platform** | `phase-01/core-platform` | **Ready for Gate 01 Approval** | *(See latest commit on `phase-01/core-platform`)* | Pending |
| **Phase 02 — Training & Assessment** | `phase-02/training-assessment` | Not Started (Blocked on Gate 01) | — | Pending |
| **Phase 03 — Operations & Release** | `phase-03/operations-release` | Not Started (Blocked on Gate 02) | — | Pending |
| **Production Go-Live** | `main` | Not Started (Separate Final Approval) | — | Pending |

---

## 2. Gate 01 Evidence Summary

- Detailed report: `docs/PHASE_01_REPORT.md`
- `npm run typecheck`: **PASSED** (`exit 0`)
- `npm run lint`: **PASSED** (`exit 0`)
- `npm test`: **PASSED** (`3/3 files, 14/14 tests`)
- `npm run build`: **PASSED** (`exit 0`)
- External provider & live DB tests: **SKIPPED** (pending owner-provided dev `MONGODB_URI` and provider selections)

---

## 3. Material Unresolved Decisions Before Phase 02 / Production

- **Before Phase 02 Gate:**
  - `DEC-01`: Official logo, brand colors, and certificate template (placeholder used until supplied)
  - `DEC-03`: Unlisted YouTube test video & owner acknowledgement of YouTube playback tracking limitations
- **Before Phase 03 / Production:**
  - `DEC-02`: Verified production email provider/sender (`senutours.lk`)
  - `DEC-04`: Approved private production file storage (e.g., Cloudflare R2) & malware policy
  - `DEC-05`: Commercial production hosting (Vercel Pro vs. VPS/Docker)
  - `DEC-06`: Dedicated MongoDB Atlas region & production tier (backups/load)
  - `DEC-08` / `DEC-09` / `DEC-10`: Retention periods, RPO/RTO/load thresholds, and official trilingual training materials
