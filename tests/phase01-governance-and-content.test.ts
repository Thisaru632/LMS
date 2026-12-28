import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { setTestDb } from "@/lib/db";
import { applyPhase01Indexes } from "@/lib/migrations";
import { redactSensitive } from "@/lib/logger";
import { runSuperAdminBootstrap } from "../scripts/bootstrap-super-admin";
import {
  submitRetentionDeleteRequest,
  upsertRetentionPolicy,
} from "@/modules/operations/retention";
import { createOrgEntity, updateOrgEntity } from "@/modules/organization/service";
import { createCourse, publishCourse, updateCourse } from "@/modules/content/service";
import { createLearningPath, listLearningPaths } from "@/modules/content/learning-paths";
import { ROLE_DEFAULT_PERMISSIONS, type AuthActor } from "@/modules/rbac/types";

let mongod: MongoMemoryServer;
let client: MongoClient;

const SUPER_ADMIN: AuthActor = {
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

describe("Phase 01 Governance, Bootstrap, Retention, Org Archive & Content Guards", () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    const db = client.db("senu_lms_gov_test");
    setTestDb(db);
    await applyPhase01Indexes(db, false);
  });

  beforeEach(async () => {
    const db = client.db("senu_lms_gov_test");
    for (const c of await db.collections()) {
      await c.deleteMany({});
    }
  });

  afterAll(async () => {
    setTestDb(undefined);
    await client?.close();
    await mongod?.stop();
  });

  it("redacts sensitive PII and credentials from log payloads", () => {
    const cleaned = redactSensitive({
      email: "user@example.invalid",
      password: "SuperSecret@123",
      nic: "199512345678",
      nested: { residentialAddress: "123 Main St", token: "abc" },
    }) as Record<string, unknown>;

    expect(cleaned.email).toBe("user@example.invalid");
    expect(cleaned.password).toBe("[REDACTED]");
    expect(cleaned.nic).toBe("[REDACTED]");
    expect((cleaned.nested as Record<string, unknown>).residentialAddress).toBe("[REDACTED]");
    expect((cleaned.nested as Record<string, unknown>).token).toBe("[REDACTED]");
  });

  it("bootstraps one-time Super Admin safely and refuses duplicate bootstrap", async () => {
    const first = await runSuperAdminBootstrap({
      fullName: "Initial Owner",
      email: "owner.test@example.invalid",
      nic: "198500000001",
      mobile: "+94770000999",
      password: "OwnerStrong@2026",
    });
    expect(first.lmsId).toBe("LMS-000001");

    await expect(
      runSuperAdminBootstrap({
        fullName: "Second Owner",
        email: "owner2.test@example.invalid",
        nic: "198500000002",
        mobile: "+94770000998",
        password: "OwnerStrong@2026",
      })
    ).rejects.toThrow(/already exists/i);
  });

  it("enforces legal/audit holds on retention delete requests", async () => {
    await upsertRetentionPolicy(SUPER_ADMIN, {
      category: "suspended_users",
      retentionDays: 365,
      autoPurgeEnabled: false,
      legalHoldActive: true,
      notes: "Active audit hold",
    });

    await expect(
      submitRetentionDeleteRequest(SUPER_ADMIN, {
        category: "suspended_users",
        targetResourceId: "user-123",
        reason: "Retention window reached",
      })
    ).rejects.toThrow(/legal\/audit hold is active/i);
  });

  it("safely archives organization entities without deleting records", async () => {
    const dept = await createOrgEntity(SUPER_ADMIN, "departments", {
      code: "FINANCE",
      name: { en: "Finance" },
      sortOrder: 3,
      active: true,
    });
    const archived = await updateOrgEntity(SUPER_ADMIN, "departments", dept.id, {
      active: false,
    });
    expect(archived.active).toBe(false);
    expect(archived.code).toBe("FINANCE");
  });

  it("rejects prerequisite cycles and enforces tri-language publish readiness", async () => {
    const path = await createLearningPath(SUPER_ADMIN, {
      code: "LP-CC-01",
      title: { en: "[TEST ONLY] Call Center Path" },
      description: { en: "Path shell" },
      courseCodes: ["CRS-A", "CRS-B"],
      isTestPlaceholder: true,
    });
    expect(path.code).toBe("LP-CC-01");
    expect((await listLearningPaths(SUPER_ADMIN)).length).toBe(1);

    const crsA = await createCourse(SUPER_ADMIN, {
      code: "CRS-A",
      title: { en: "Course A" },
      description: { en: "Desc A" },
      targetAudience: "ALL",
      prerequisites: [],
      approvedLocales: ["en", "si"],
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
    });

    // Missing Sinhala translation when 'si' is in approvedLocales must block publish
    await expect(publishCourse(SUPER_ADMIN, crsA.id)).rejects.toThrow(
      /missing required title or description/i
    );

    await createCourse(SUPER_ADMIN, {
      code: "CRS-B",
      title: { en: "Course B" },
      description: { en: "Desc B" },
      targetAudience: "ALL",
      prerequisites: ["CRS-A"],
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
    });

    // Updating CRS-A to depend on CRS-B creates cycle CRS-A -> CRS-B -> CRS-A
    await expect(
      updateCourse(SUPER_ADMIN, crsA.id, { prerequisites: ["CRS-B"] })
    ).rejects.toThrow(/prerequisite cycle/i);
  });
});
