import type { Db } from "mongodb";

export interface MigrationIndexSpec {
  collection: string;
  key: Record<string, 1 | -1>;
  options?: {
    unique?: boolean;
    expireAfterSeconds?: number;
    sparse?: boolean;
    name?: string;
  };
}

export const PHASE_01_INDEXES: MigrationIndexSpec[] = [
  // Users
  { collection: "users", key: { lmsId: 1 }, options: { unique: true, name: "uniq_users_lmsId" } },
  { collection: "users", key: { usernameNormalized: 1 }, options: { unique: true, name: "uniq_users_username" } },
  { collection: "users", key: { emailNormalized: 1 }, options: { unique: true, name: "uniq_users_email" } },
  { collection: "users", key: { nicBlindIndex: 1 }, options: { unique: true, sparse: true, name: "uniq_users_nic_blind" } },
  { collection: "users", key: { status: 1, role: 1 }, options: { name: "idx_users_status_role" } },
  // Registration Requests
  { collection: "registrationRequests", key: { status: 1, createdAt: -1 }, options: { name: "idx_reg_status_created" } },
  { collection: "registrationRequests", key: { emailNormalized: 1 }, options: { name: "idx_reg_email" } },
  { collection: "registrationRequests", key: { nicBlindIndex: 1 }, options: { name: "idx_reg_nic_blind" } },
  // Sessions
  { collection: "sessions", key: { tokenHash: 1 }, options: { unique: true, name: "uniq_sessions_tokenHash" } },
  { collection: "sessions", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: "ttl_sessions_expiresAt" } },
  { collection: "sessions", key: { userId: 1 }, options: { name: "idx_sessions_userId" } },
  // Auth Tokens (password setup / reset)
  { collection: "authTokens", key: { tokenHash: 1 }, options: { unique: true, name: "uniq_authTokens_tokenHash" } },
  { collection: "authTokens", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: "ttl_authTokens_expiresAt" } },
  // Organization taxonomy collections
  { collection: "departments", key: { code: 1 }, options: { unique: true, name: "uniq_departments_code" } },
  { collection: "designations", key: { code: 1 }, options: { unique: true, name: "uniq_designations_code" } },
  { collection: "employeeLevels", key: { code: 1 }, options: { unique: true, name: "uniq_levels_code" } },
  { collection: "teams", key: { code: 1 }, options: { unique: true, name: "uniq_teams_code" } },
  { collection: "partnerGroups", key: { code: 1 }, options: { unique: true, name: "uniq_partnerGroups_code" } },
  { collection: "batches", key: { code: 1 }, options: { unique: true, name: "uniq_batches_code" } },
  // Supervisor Delegations
  { collection: "supervisorDelegations", key: { toSupervisorId: 1, startAt: 1, endAt: 1 }, options: { name: "idx_delegations_window" } },
  // Content: Learning Paths & Courses
  { collection: "learningPaths", key: { code: 1 }, options: { unique: true, name: "uniq_learningPaths_code" } },
  { collection: "courses", key: { code: 1 }, options: { unique: true, name: "uniq_courses_code" } },
  { collection: "courses", key: { status: 1, updatedAt: -1 }, options: { name: "idx_courses_status" } },
  { collection: "courseVersions", key: { courseId: 1, versionNumber: 1 }, options: { unique: true, name: "uniq_courseVersions_ver" } },
  // File Assets
  { collection: "fileAssets", key: { storageKey: 1 }, options: { unique: true, name: "uniq_fileAssets_key" } },
  { collection: "fileAssets", key: { ownerUserId: 1, category: 1 }, options: { name: "idx_fileAssets_owner" } },
  // Audit Logs
  { collection: "auditLogs", key: { createdAt: -1 }, options: { name: "idx_audit_createdAt" } },
  { collection: "auditLogs", key: { resourceType: 1, resourceId: 1 }, options: { name: "idx_audit_resource" } },
];

export const PHASE_02_INDEXES: MigrationIndexSpec[] = [
  // Assignment Rules & Enrollments
  {
    collection: "assignmentRules",
    key: { active: 1, departmentId: 1, designationId: 1, employeeLevelId: 1 },
    options: { name: "idx_assignmentRules_match" },
  },
  {
    collection: "enrollments",
    key: { userId: 1, courseId: 1, courseVersionNumber: 1 },
    options: { unique: true, name: "uniq_enrollments_user_course_ver" },
  },
  {
    collection: "enrollments",
    key: { userId: 1, status: 1, dueAt: 1 },
    options: { name: "idx_enrollments_user_status" },
  },
  // Video Progress
  {
    collection: "videoProgress",
    key: { enrollmentId: 1, lessonId: 1 },
    options: { unique: true, name: "uniq_videoProgress_enroll_lesson" },
  },
  // Question Banks & Exam Attempts
  {
    collection: "questionBanks",
    key: { courseId: 1, active: 1, versionNumber: 1 },
    options: { name: "idx_questionBanks_course" },
  },
  {
    collection: "examAttempts",
    key: { enrollmentId: 1, attemptNumber: 1 },
    options: { unique: true, name: "uniq_examAttempts_enroll_num" },
  },
  {
    collection: "examAttempts",
    key: { userId: 1, submittedAt: -1 },
    options: { name: "idx_examAttempts_user" },
  },
  // Practical Submissions & Approvals
  {
    collection: "practicalSubmissions",
    key: { enrollmentId: 1, createdAt: -1 },
    options: { name: "idx_practical_enroll" },
  },
  {
    collection: "completionApprovals",
    key: { enrollmentId: 1, decidedAt: -1 },
    options: { name: "idx_approvals_enroll" },
  },
  // Certificates (unique per enrollment & unique certificateId)
  {
    collection: "certificates",
    key: { certificateId: 1 },
    options: { unique: true, name: "uniq_certificates_certId" },
  },
  {
    collection: "certificates",
    key: { enrollmentId: 1 },
    options: { unique: true, name: "uniq_certificates_enrollmentId" },
  },
  {
    collection: "certificates",
    key: { userId: 1, issuedAt: -1 },
    options: { name: "idx_certificates_user" },
  },
  // Durable Internal Domain Events (for Phase 03 notification delivery)
  {
    collection: "domainEvents",
    key: { idempotencyKey: 1 },
    options: { unique: true, name: "uniq_domainEvents_idempotency" },
  },
  {
    collection: "domainEvents",
    key: { status: 1, createdAt: 1 },
    options: { name: "idx_domainEvents_status" },
  },
];

export const PHASE_03_INDEXES: MigrationIndexSpec[] = [
  {
    collection: "trainingEvents",
    key: { startAt: 1, endAt: 1 },
    options: { name: "idx_trainingEvents_window" },
  },
  {
    collection: "notifications",
    key: { userId: 1, readAt: 1, createdAt: -1 },
    options: { name: "idx_notifications_user_unread" },
  },
  {
    collection: "notificationOutbox",
    key: { idempotencyKey: 1 },
    options: { unique: true, name: "uniq_outbox_idempotency" },
  },
  {
    collection: "notificationOutbox",
    key: { status: 1, nextRetryAt: 1 },
    options: { name: "idx_outbox_retry" },
  },
];

export async function applyPhase01Indexes(db: Db, dryRun = false): Promise<string[]> {
  return applyIndexSpecs(
    db,
    [...PHASE_01_INDEXES, ...PHASE_02_INDEXES, ...PHASE_03_INDEXES],
    dryRun
  );
}

async function applyIndexSpecs(
  db: Db,
  specs: MigrationIndexSpec[],
  dryRun = false
): Promise<string[]> {
  const log: string[] = [];
  for (const spec of specs) {
    const desc = `${spec.collection}.${spec.options?.name ?? JSON.stringify(spec.key)}`;
    if (dryRun) {
      log.push(`[DRY-RUN] Would ensure index ${desc}`);
    } else {
      await db.collection(spec.collection).createIndex(spec.key, spec.options);
      log.push(`[APPLIED] Ensured index ${desc}`);
    }
  }
  return log;
}
