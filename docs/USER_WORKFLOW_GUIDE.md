# SENU Training Academy — Non-Technical User & Business Workflow Guide

This guide explains how **SENU Training Academy** works in day-to-day company operations—without technical jargon—showing what each section does and how every role connects together.

---

## 1. The Big Picture: How Everything Connects

```mermaid
flowchart LR
    A["1. New Staff / Partner\nRegisters Online"] --> B["2. Admin Verifies\n& Approves"]
    B --> C["3. System Auto-Assigns\nRelevant Courses"]
    C --> D["4. Learner Watches Videos (90%+)\n& Takes MCQ Exam"]
    D --> E["5. Learner Submits Practical /\nDoes Role-Play"]
    E --> F["6. Supervisor Reviews Practical\n& Gives Final Approval"]
    F --> G["7. Digital Certificate\nIssued Automatically"]
    G --> H["8. Management Views Reports\n& Exports Excel / PDF"]
```

---

## 2. Who Uses the System? (The 5 People Roles)

1. **Learner (Call Center Employee or Partner Programme Booking Coordinator):** Takes assigned courses, watches training videos, completes exams, submits practical work, attends scheduled live sessions, and downloads certificates.
2. **Supervisor / Trainer:** Checks only their own team's or partner group's learners, grades practical tasks/role-plays, gives final sign-off, and receives alerts when a learner is overdue.
3. **Admin:** Approves new user registrations, places people into the right department/batch, creates courses & exam banks, and grants extra exam attempts if someone has a valid reason.
4. **Super Admin (Company Owner / System Head):** Has full control—adds new departments (e.g., Drivers, Finance, HR later), sets temporary supervisor cover when a supervisor is on leave, and views the Audit Log.
5. **Management (Report Viewer):** Read-only view of company training progress, pass rates, overdue staff, and Excel/PDF reports—cannot accidentally edit courses or user accounts.

---

## 3. Section-by-Section Guide (What Every Menu Tab Does)

### A. Register & Sign In (How a New Person Joins)
- **Step 1 (Self-Registration):** A new Call Center staff member or Partner Coordinator opens the **Register** page, enters their 8 personal details (Full Name, NIC, Date of Birth, Profile Photo, Mobile, WhatsApp, Email, Address), and picks whether they are an Employee or Partner Coordinator.
  - *Important:* Submitting the form does **not** let them enter the system yet. Their status is **Pending Approval**.
- **Step 2 (Admin Verification — `Registrations` tab):** An Admin checks the application (making sure it's a real person and not a duplicate), approves it, and assigns their **Department / Partner Group, Job Designation, Level, and Batch**.
- **Step 3 (Activation):** The system automatically creates a permanent **LMS ID** (like `LMS-000001`) and sends the person a one-time email link to create their password. Only after setting a password can they log in (using either their email or username).
- **When someone leaves the company (`Users` tab):** Admin clicks **Suspend**. The person is logged out immediately and can no longer access the academy, while all their past training records stay safely preserved.

### B. Dashboard (Home Screen)
- Every person sees a home screen tailored to their role:
  - **Learners** see their LMS ID, language switcher (`EN / සිං / தமி`), and the 4 mandatory rules to finish any course.
  - **Admins / Supervisors / Management** see quick access to their approval queues, teams, and reports.

### C. Courses (Where Training Happens)
- Courses are organized simply: **Learning Path → Course → Modules → Lessons** (unlisted YouTube training videos, PDFs, Word guides, images).
- **Automatic Assignment:** As soon as Admin places a person in e.g. *Call Center – Level 1*, the system automatically assigns the right courses with due dates. If they later move to another department, they get the new department's courses while keeping all their old completed courses.
- **Prerequisites (Locked Courses):** If *Course 2* requires *Course 1* first, the learner cannot jump ahead until *Course 1* is completed.
- **How a Learner Finishes a Course (The 4 Mandatory Gates):**
  1. **Gate 1 — Watch Videos (≥ 90%):** Learner watches every required YouTube training video. Skipping straight to the end or replaying the same first minute over and over does **not** count.
  2. **Gate 2 — Pass MCQ Exam:** Only unlocks after videos reach 90%. The exam is timed, picks random questions from the course bank, and grades automatically. If a learner runs out of attempts, only an Admin can grant an extra attempt (with a recorded reason).
  3. **Gate 3 — Pass Practical Assessment:** Learner uploads proof (screenshots/documents) or completes a live role-play/observation checked by their Supervisor. If they fail, the Supervisor gives feedback and they can redo it.
  4. **Gate 4 — Final Supervisor Approval:** Once Gates 1, 2, and 3 are all passed, the Supervisor reviews the learner's overall progress and clicks **Approve** (or **Reject** with feedback to fix something).

### D. Supervisor Queue (For Trainers & Team Leads)
- Supervisors only see learners from **their own assigned team/department/partner group** (they cannot see other departments).
- Here they grade **Practical submissions** and give **Gate 4 Final Approval**.
- **On-Leave Cover (Delegation):** If Supervisor A goes on leave for 5 days, Super Admin can temporarily delegate Supervisor A's team to Supervisor B for those exact 5 days. After day 5, access stops automatically.

### E. Certificates (Proof of Completion)
- The moment a Supervisor gives **Gate 4 Final Approval**, the system automatically creates **one unique Digital PDF Certificate** (e.g. `CERT-000001`) with the learner's name, course title, date, and marks/grade.
- Learners can download their own certificates anytime from the **Certificates** tab. Nobody else (except their Supervisor/Admin) can download another learner's certificate.

### F. Calendar & Notifications (Deadlines & Live Classes)
- **Calendar:** Shows course deadlines and scheduled live training sessions (in Sri Lanka time `Asia/Colombo`) with the company's authorized meeting link (Zoom/Google Meet/Teams) and the class language.
- **Notifications:** Every user has an in-app bell/inbox plus email alerts for new course assignments, upcoming deadlines, exam results, practical feedback, approvals, and certificates.
- **Overdue Escalation:** If a learner misses a course deadline, the system automatically alerts both the learner **and** their assigned Supervisor.

### G. Reports (For Management & Admins)
- Shows real-time numbers for the manager's permitted departments/partner groups:
  - How many courses are Assigned, Not Started, In Progress, Completed, Overdue, or Waiting for Supervisor Approval.
  - Exam pass rates (showing both unique learners passed and total attempts).
  - Who needs retraining and a controlled LMS progress ranking.
- Managers can click **Excel (.xlsx)** or **PDF** to download reports for meetings. Private personal data (NIC, home address, date of birth, photo) is hidden from routine reports.

### H. Organization & Audit Log (Admin / Super Admin Control)
- **Organization:** Where Super Admin sets up Departments, Job Designations, Employee Levels, Teams, Partner Groups, and Training Batches. When Senu wants to add **Drivers, Finance, HR, or Operations** later, Admin simply adds them here—no developer needed.
- **Audit Log (Super Admin only):** A permanent security diary recording every important action (who approved a user, who suspended someone, who gave an extra exam attempt, who approved a certificate, who exported a report, and when).
