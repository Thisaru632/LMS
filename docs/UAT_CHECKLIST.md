# SENU Training Academy — Owner User Acceptance Testing (UAT) Checklist

**Status:** PENDING OWNER EXECUTION & SIGN-OFF *(Do not prefill results)*

---

## 1. Pre-UAT Checklist
- [ ] Dedicated preview MongoDB Atlas database provisioned (separate from Senu ERP DB)
- [ ] `DEV_PREVIEW_BYPASS_AUTH` disabled (`false` / unset)
- [ ] Official Senu logo, colors & certificate wording approved (`DEC-01`)
- [ ] Official unlisted YouTube training videos & trilingual course materials uploaded (`DEC-03`, `DEC-10`)
- [ ] Verified test email inbox or sender configured (`DEC-02`)

---

## 2. Per-Role UAT Scenarios

### A. Self-Registration & Admin Onboarding
- [ ] **UAT-01:** Applicant submits all 8 mandatory fields + photo + `Partner Coordinator` in English, Sinhala, and Tamil. Duplicate NIC/email is rejected without merging.
- [ ] **UAT-02:** Pending applicant is blocked from logging in.
- [ ] **UAT-03:** Admin approves application, assigns role/dept/partner group/batch, and confirms unique `LMS ID` + username are generated.
- [ ] **UAT-04:** Applicant activates account via single-use email setup link (reusing link fails) and signs in with both email and username.
- [ ] **UAT-05:** Admin suspends test user → active session is revoked immediately; reactivation restores login without losing history.

### B. Learner Training Journey (Call Center & Partner Programme)
- [ ] **UAT-06:** Auto-assigned courses appear on Learner Dashboard with due dates; prerequisite-locked course cannot be started early.
- [ ] **UAT-07:** Skipping to end of required YouTube video does NOT complete Gate 1; watching ≥ 90% distinct coverage unlocks MCQ exam.
- [ ] **UAT-08:** Learner completes timed MCQ; answer keys are not visible in browser network tab; Admin extra-attempt grant works with recorded rationale.
- [ ] **UAT-09:** Learner submits practical evidence; scoped Supervisor evaluates rubric (and tests reassessment loop on failure).
- [ ] **UAT-10:** Scoped Supervisor (and active time-bounded Delegate) approves Gate 4 → course completes and single unique PDF certificate downloads cleanly. Another learner cannot download this certificate.

### C. Operations, Calendar, Notifications & Management Reports
- [ ] **UAT-11:** Scheduled live session appears in `Asia/Colombo` time with authorized meeting link; overdue reminder escalates to assigned Supervisor without duplicates.
- [ ] **UAT-12:** Management Viewer views scoped KPIs (read-only; cannot edit courses/users) and opens exported `.xlsx` and `.pdf` reports with zero NIC/DOB/address leakage.
- [ ] **UAT-13:** Mobile (`375px`), tablet (`768px`), and desktop (`1280px`) layouts render cleanly in English, Sinhala, and Tamil with keyboard navigation.

---

## 3. Owner UAT Sign-Off

| Role | Name | Decision (Approve / Reject) | Date | Signature / Note |
|---|---|---|---|---|
| **Senu Owner / Sponsor** | | | | |
| **Call Center Lead** | | | | |
| **Partner Programme Lead** | | | | |
