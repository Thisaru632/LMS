import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { setTestDb } from "@/lib/db";
import { applyPhase01Indexes } from "@/lib/migrations";
import { clearDevSentEmails, getDevSentEmails } from "@/lib/email";
import { registrationSchema } from "@/modules/identity/schemas";
import {
  approveRegistration,
  completePasswordReset,
  completePasswordSetup,
  loginWithCredentials,
  reactivateUser,
  requestPasswordReset,
  submitRegistration,
  suspendUser,
  validateSession,
} from "@/modules/identity/service";
import {
  createOrgEntity,
  createSupervisorDelegation,
  revokeSupervisorDelegation,
} from "@/modules/organization/service";
import {
  archiveCourse,
  createCourse,
  publishCourse,
} from "@/modules/content/service";
import { canAccessScopedTarget } from "@/modules/rbac/guard";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AuthActor,
} from "@/modules/rbac/types";
import { listAuditLogs } from "@/modules/audit/service";

let mongod: MongoMemoryServer;
let client: MongoClient;

const SUPER_ADMIN_ACTOR: AuthActor = {
  userId: "000000000000000000000001",
  lmsId: "LMS-000000",
  username: "root_admin",
  email: "root@example.invalid",
  fullName: "Test Super Admin",
  role: "SUPER_ADMIN",
  permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
  orgScope: { global: true },
  sessionId: "sess-root",
  sessionVersion: 1,
};

function makeRegPayload(index: number) {
  return {
    fullName: `Test Learner ${index}`,
    nic: `19950000${String(index).padStart(4, "0")}`,
    dob: "1995-05-15",
    profilePhotoFileId: `photo-${index}`,
    mobile: `+9477100${String(index).padStart(4, "0")}`,
    whatsapp: `+9477100${String(index).padStart(4, "0")}`,
    email: `learner${index}@example.invalid`,
    residentialAddress: `${index} Test Lane, Colombo`,
    requestedUserType: "EMPLOYEE" as const,
  };
}

describe("Phase 01 Core Platform — Lifecycle, RBAC, Concurrency & Audit", () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    const db = client.db("senu_lms_test");
    setTestDb(db);
    await applyPhase01Indexes(db, false);
  });

  beforeEach(async () => {
    clearDevSentEmails();
    const db = client.db("senu_lms_test");
    const collections = await db.collections();
    for (const c of collections) {
      await c.deleteMany({});
    }
  });

  afterAll(async () => {
    setTestDb(undefined);
    await client?.close();
    await mongod?.stop();
  });

  it("rejects role escalation payload on registration (NEG-RBAC-01)", () => {
    const tampered = { ...makeRegPayload(1), role: "SUPER_ADMIN" };
    const result = registrationSchema.safeParse(tampered);
    expect(result.success).toBe(false);
  });

  it("executes full registration -> approval -> setup -> email/username login -> suspension revocation -> reactivation", async () => {
    const reg = await submitRegistration(makeRegPayload(1));
    expect(reg.status).toBe("PENDING");

    // Duplicate email/NIC must be rejected without silent merge
    await expect(submitRegistration(makeRegPayload(1))).rejects.toThrow(
      /already exists/i
    );

    // Admin approves registration
    const approved = await approveRegistration(SUPER_ADMIN_ACTOR, reg.id, {
      role: "EMPLOYEE",
      departmentId: "CALL_CENTER",
    });
    expect(approved.lmsId).toBe("LMS-000001");
    expect(approved.username).toBe("lms000001");
    expect(approved.status).toBe("APPROVED_PENDING_SETUP");

    // Cannot log in before password setup
    await expect(
      loginWithCredentials(approved.username, "SenuStrong@2026")
    ).rejects.toThrow(/invalid credentials/i);

    // Extract single-use setup token from mock email
    const emails = getDevSentEmails();
    expect(emails.length).toBe(1);
    const tokenMatch = emails[0].text.match(/token=([^\s]+)/);
    expect(tokenMatch).not.toBeNull();
    const rawToken = decodeURIComponent(tokenMatch![1]);

    // Complete password setup
    const setupRes = await completePasswordSetup(rawToken, "SenuStrong@2026");
    expect(setupRes.status).toBe("ACTIVE");

    // Reusing setup token must fail
    await expect(
      completePasswordSetup(rawToken, "AnotherPass@2026")
    ).rejects.toThrow(/invalid|used|expired/i);

    // Login via email AND via case-insensitive username
    const emailLogin = await loginWithCredentials(
      "LEARNER1@EXAMPLE.INVALID",
      "SenuStrong@2026"
    );
    expect(emailLogin.actor.lmsId).toBe("LMS-000001");

    const userLogin = await loginWithCredentials("LMS000001", "SenuStrong@2026");
    expect(userLogin.actor.userId).toBe(emailLogin.actor.userId);
    expect(await validateSession(userLogin.rawSessionToken)).not.toBeNull();

    // Suspend user -> immediately revokes active sessions and blocks new login
    await suspendUser(SUPER_ADMIN_ACTOR, approved.userId, "Staff resigned");
    expect(await validateSession(userLogin.rawSessionToken)).toBeNull();
    await expect(
      loginWithCredentials("lms000001", "SenuStrong@2026")
    ).rejects.toThrow(/invalid credentials/i);

    // Reactivate user -> login works again
    await reactivateUser(SUPER_ADMIN_ACTOR, approved.userId, "Rejoined company");
    const relogin = await loginWithCredentials("lms000001", "SenuStrong@2026");
    expect(relogin.actor.lmsId).toBe("LMS-000001");

    // Password reset revokes existing session
    await requestPasswordReset("lms000001");
    const resetMail = getDevSentEmails().find((e) => e.template === "password_reset");
    expect(resetMail).toBeDefined();
    const resetToken = decodeURIComponent(resetMail!.text.match(/token=([^\s]+)/)![1]);
    await completePasswordReset(resetToken, "NewStrongPass@2026");
    expect(await validateSession(relogin.rawSessionToken)).toBeNull();
  });

  it("allocates unique atomic LMS IDs under concurrent Admin approvals", async () => {
    const regs = await Promise.all(
      Array.from({ length: 12 }, (_, i) => submitRegistration(makeRegPayload(i + 10)))
    );

    const approved = await Promise.all(
      regs.map((r) =>
        approveRegistration(SUPER_ADMIN_ACTOR, r.id, {
          role: "PARTNER_COORDINATOR",
          partnerGroupId: "PARTNER_PROG",
        })
      )
    );

    const uniqueLmsIds = new Set(approved.map((a) => a.lmsId));
    const uniqueUsernames = new Set(approved.map((a) => a.username));
    expect(uniqueLmsIds.size).toBe(12);
    expect(uniqueUsernames.size).toBe(12);
  });

  it("enforces Supervisor organizational scope and temporary delegation windows", async () => {
    const supervisorB: AuthActor = {
      userId: "sup-b",
      lmsId: "LMS-900002",
      username: "supb",
      email: "supb@example.invalid",
      fullName: "Supervisor B",
      role: "SUPERVISOR",
      permissions: ROLE_DEFAULT_PERMISSIONS.SUPERVISOR,
      orgScope: { departmentIds: ["CALL_CENTER"] },
      sessionId: "s-b",
      sessionVersion: 1,
    };

    // Out-of-scope Partner Programme learner denied by default
    const deniedBefore = await canAccessScopedTarget(supervisorB, {
      partnerGroupId: "PARTNER_PROG",
    });
    expect(deniedBefore.allowed).toBe(false);

    // Create active temporary delegation
    const now = Date.now();
    const del = await createSupervisorDelegation(SUPER_ADMIN_ACTOR, {
      fromSupervisorId: "sup-a",
      toSupervisorId: "sup-b",
      scopes: { partnerGroupIds: ["PARTNER_PROG"] },
      startAt: new Date(now - 60_000).toISOString(),
      endAt: new Date(now + 3600_000).toISOString(),
      reason: "Covering annual leave",
    });

    const allowedDuring = await canAccessScopedTarget(supervisorB, {
      partnerGroupId: "PARTNER_PROG",
    });
    expect(allowedDuring.allowed).toBe(true);
    expect(allowedDuring.delegationId).toBe(del.id);

    // Revoke delegation -> access immediately revoked
    await revokeSupervisorDelegation(SUPER_ADMIN_ACTOR, del.id, "Supervisor returned early");
    const deniedAfter = await canAccessScopedTarget(supervisorB, {
      partnerGroupId: "PARTNER_PROG",
    });
    expect(deniedAfter.allowed).toBe(false);
  });

  it("manages organization taxonomy, course versions, RBAC write blocks, and hash-chained audit logs", async () => {
    const dept = await createOrgEntity(SUPER_ADMIN_ACTOR, "departments", {
      code: "OPERATIONS",
      name: { en: "Operations & Dispatch" },
      sortOrder: 2,
      active: true,
    });
    expect(dept.code).toBe("OPERATIONS");

    // Management role is read-only and blocked from creating courses
    const managementActor: AuthActor = {
      ...SUPER_ADMIN_ACTOR,
      userId: "mgmt-1",
      role: "MANAGEMENT",
      permissions: ROLE_DEFAULT_PERMISSIONS.MANAGEMENT,
    };
    await expect(
      createCourse(managementActor, {
        code: "UNAUTH-01",
        title: { en: "Unauthorized" },
        description: { en: "Should fail" },
        targetAudience: "ALL",
        prerequisites: [],
        approvedLocales: ["en"],
        isTestPlaceholder: true,
        gatesConfig: {
          minVideoCoveragePct: 90,
          mcqRequired: true,
          mcqPassMarkPct: 70,
          mcqTimeLimitMinutes: 30,
          mcqMaxAttempts: 3,
          practicalRequired: true,
          supervisorApprovalRequired: true,
        },
        modules: [],
      })
    ).rejects.toThrow(/forbidden/i);

    // Admin creates, publishes (v1), and archives course
    const course = await createCourse(SUPER_ADMIN_ACTOR, {
      code: "TEST-CC-101",
      title: { en: "[TEST ONLY] Customer Handling" },
      description: { en: "Placeholder shell" },
      targetAudience: "CALL_CENTER",
      prerequisites: [],
      approvedLocales: ["en"],
      isTestPlaceholder: true,
      gatesConfig: {
        minVideoCoveragePct: 90,
        mcqRequired: true,
        mcqPassMarkPct: 75,
        mcqTimeLimitMinutes: 25,
        mcqMaxAttempts: 3,
        practicalRequired: true,
        supervisorApprovalRequired: true,
      },
      modules: [],
    });
    const pub = await publishCourse(SUPER_ADMIN_ACTOR, course.id);
    expect(pub.versionNumber).toBe(1);
    const arch = await archiveCourse(SUPER_ADMIN_ACTOR, course.id);
    expect(arch.status).toBe("ARCHIVED");

    // Verify append-only audit log hash chain
    const audit = await listAuditLogs({ limit: 50 });
    expect(audit.total).toBeGreaterThanOrEqual(4);
    const chronological = [...audit.items].reverse();
    expect(chronological[0].prevEventHash).toBe("GENESIS");
    for (let i = 1; i < chronological.length; i++) {
      expect(chronological[i].prevEventHash).toBe(chronological[i - 1].eventHash);
    }
  });
});
