import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import ExcelJS from "exceljs";
import { setTestDb } from "@/lib/db";
import { applyPhase01Indexes } from "@/lib/migrations";
import { clearDevSentEmails, getDevSentEmails } from "@/lib/email";
import { decryptPii, encryptPii, computeNicBlindIndex, maskNic, hashPassword } from "@/lib/crypto";
import {
  createTrainingEvent,
  listNotificationsForActor,
  listTrainingEventsForActor,
  processNotificationsAndReminders,
} from "@/modules/notifications/service";
import {
  exportAnalyticsExcel,
  exportAnalyticsPdf,
  getScopedManagementAnalytics,
  sanitizeSpreadsheetCell,
} from "@/modules/reporting/service";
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

describe("Phase 03 Operations: Calendar, Outbox Idempotency, Scoped Analytics/Exports, Backup/Restore & 60-VU Load Benchmark", () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    const db = client.db("senu_lms_p3_source");
    setTestDb(db);
    await applyPhase01Indexes(db, false);
  });

  beforeEach(async () => {
    clearDevSentEmails();
    const db = client.db("senu_lms_p3_source");
    for (const c of await db.collections()) {
      await c.deleteMany({});
    }
  });

  afterAll(async () => {
    setTestDb(undefined);
    await client?.close();
    await mongod?.stop();
  });

  it("neutralizes Excel formula injection on untrusted strings", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell("Kasun Perera")).toBe("Kasun Perera");
  });

  it("delivers idempotent reminders/escalations, scoped analytics, valid Excel/PDF exports, and verified isolated backup/restore", async () => {
    const db = client.db("senu_lms_p3_source");
    const now = new Date();
    const passHash = await hashPassword("BenchPass@2026");

    // Seed Call Center learner, Partner learner, and Call Center Supervisor
    const [ccLearnerRes, ppLearnerRes, ccSupRes] = await Promise.all([
      db.collection("users").insertOne({
        lmsId: "LMS-000101",
        username: "lms000101",
        usernameNormalized: "lms000101",
        email: "cc1@example.invalid",
        emailNormalized: "cc1@example.invalid",
        status: "ACTIVE",
        role: "EMPLOYEE",
        permissions: ROLE_DEFAULT_PERMISSIONS.EMPLOYEE,
        orgScope: {},
        placement: { departmentId: "CALL_CENTER" },
        profile: {
          fullName: "=MaliciousName",
          nicEncrypted: encryptPii("199500000101"),
          nicMasked: maskNic("199500000101"),
          dobEncrypted: encryptPii("1995-01-01"),
          residentialAddressEncrypted: encryptPii("Colombo 03"),
          mobile: "+94770000101",
          whatsapp: "+94770000101",
        },
        nicBlindIndex: computeNicBlindIndex("199500000101"),
        passwordHash: passHash,
        sessionVersion: 1,
        preferredLocale: "en",
        createdAt: now,
        updatedAt: now,
      }),
      db.collection("users").insertOne({
        lmsId: "LMS-000102",
        username: "lms000102",
        usernameNormalized: "lms000102",
        email: "pp1@example.invalid",
        emailNormalized: "pp1@example.invalid",
        status: "ACTIVE",
        role: "PARTNER_COORDINATOR",
        permissions: ROLE_DEFAULT_PERMISSIONS.PARTNER_COORDINATOR,
        orgScope: {},
        placement: { partnerGroupId: "PARTNER_PROG" },
        profile: {
          fullName: "Partner User",
          nicEncrypted: encryptPii("199500000102"),
          nicMasked: maskNic("199500000102"),
          dobEncrypted: encryptPii("1995-02-02"),
          residentialAddressEncrypted: encryptPii("Kandy"),
          mobile: "+94770000102",
          whatsapp: "+94770000102",
        },
        nicBlindIndex: computeNicBlindIndex("199500000102"),
        passwordHash: passHash,
        sessionVersion: 1,
        preferredLocale: "si",
        createdAt: now,
        updatedAt: now,
      }),
      db.collection("users").insertOne({
        lmsId: "LMS-000103",
        username: "lms000103",
        usernameNormalized: "lms000103",
        email: "sup1@example.invalid",
        emailNormalized: "sup1@example.invalid",
        status: "ACTIVE",
        role: "SUPERVISOR",
        permissions: ROLE_DEFAULT_PERMISSIONS.SUPERVISOR,
        orgScope: { departmentIds: ["CALL_CENTER"] },
        placement: { departmentId: "CALL_CENTER" },
        profile: {
          fullName: "CC Supervisor",
          nicEncrypted: encryptPii("199000000103"),
          nicMasked: maskNic("199000000103"),
          dobEncrypted: encryptPii("1990-01-01"),
          residentialAddressEncrypted: encryptPii("Colombo 07"),
          mobile: "+94770000103",
          whatsapp: "+94770000103",
        },
        nicBlindIndex: computeNicBlindIndex("199000000103"),
        passwordHash: passHash,
        sessionVersion: 1,
        preferredLocale: "en",
        createdAt: now,
        updatedAt: now,
      }),
    ]);

    const ccLearnerId = ccLearnerRes.insertedId.toHexString();
    const ppLearnerId = ppLearnerRes.insertedId.toHexString();
    const ccSupId = ccSupRes.insertedId.toHexString();

    // Seed overdue enrollment for Call Center learner & completed enrollment for Partner learner
    await db.collection("enrollments").insertMany([
      {
        userId: ccLearnerId,
        courseId: "c1",
        courseCode: "TEST-CC-01",
        courseVersionNumber: 1,
        source: "AUTO_RULE",
        status: "IN_PROGRESS",
        dueAt: new Date(now.getTime() - 24 * 3600 * 1000), // Overdue
        extraExamAttemptsGranted: 0,
        gateStatus: { videoPassed: true, mcqPassed: false, practicalPassed: false, supervisorApproved: false },
        createdAt: now,
        updatedAt: now,
      },
      {
        userId: ppLearnerId,
        courseId: "c2",
        courseCode: "TEST-PP-01",
        courseVersionNumber: 1,
        source: "AUTO_RULE",
        status: "COMPLETED",
        dueAt: new Date(now.getTime() + 7 * 24 * 3600 * 1000),
        extraExamAttemptsGranted: 0,
        gateStatus: { videoPassed: true, mcqPassed: true, practicalPassed: true, supervisorApproved: true },
        completedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    // 1. Calendar session scoped to Call Center
    await createTrainingEvent(SUPER_ADMIN, {
      title: { en: "[TEST ONLY] Live Call Handling Workshop" },
      startAt: new Date(now.getTime() + 3600_000).toISOString(),
      endAt: new Date(now.getTime() + 7200_000).toISOString(),
      meetingUrl: "https://meet.example.invalid/senu-test",
      departmentIds: ["CALL_CENTER"],
      partnerGroupIds: [],
      batchIds: [],
      liveClassLanguage: "si",
    });

    const ccActor: AuthActor = {
      userId: ccLearnerId,
      lmsId: "LMS-000101",
      username: "lms000101",
      email: "cc1@example.invalid",
      fullName: "=MaliciousName",
      role: "EMPLOYEE",
      permissions: ROLE_DEFAULT_PERMISSIONS.EMPLOYEE,
      orgScope: {},
      sessionId: "s1",
      sessionVersion: 1,
    };
    const supActor: AuthActor = {
      userId: ccSupId,
      lmsId: "LMS-000103",
      username: "lms000103",
      email: "sup1@example.invalid",
      fullName: "CC Supervisor",
      role: "SUPERVISOR",
      permissions: ROLE_DEFAULT_PERMISSIONS.SUPERVISOR,
      orgScope: { departmentIds: ["CALL_CENTER"] },
      sessionId: "s3",
      sessionVersion: 1,
    };

    expect((await listTrainingEventsForActor(ccActor)).length).toBe(1);

    // 2. Run reminder & escalation job TWICE on same day -> zero duplicates!
    const run1 = await processNotificationsAndReminders(now);
    expect(run1.overdueEscalations).toBe(1);
    expect(run1.sentInApp).toBe(2); // 1 learner overdue + 1 supervisor escalation
    expect(run1.sentEmail).toBe(1);

    const run2 = await processNotificationsAndReminders(now);
    expect(run2.sentInApp).toBe(0);
    expect(run2.sentEmail).toBe(0);
    expect(getDevSentEmails().length).toBe(1);

    const supNotifs = await listNotificationsForActor(supActor);
    expect(supNotifs.length).toBe(1);
    expect(supNotifs[0].title).toContain("LMS-000101");

    // 3. Scoped Management Analytics: Call Center Manager sees ONLY Call Center (1 enrollment, 0 Partner)
    const ccManager: AuthActor = {
      ...SUPER_ADMIN,
      userId: "mgmt-cc",
      role: "MANAGEMENT",
      permissions: ROLE_DEFAULT_PERMISSIONS.MANAGEMENT,
      orgScope: { departmentIds: ["CALL_CENTER"] },
    };
    const analytics = await getScopedManagementAnalytics(ccManager);
    expect(analytics.summary.totalEnrollments).toBe(1);
    expect(analytics.summary.overdue).toBe(1);
    expect(analytics.summary.completed).toBe(0);

    // 4. Valid Excel (.xlsx with formula-injection protection) & PDF exports
    const xlsxBuf = await exportAnalyticsExcel(ccManager);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuf as unknown as ArrayBuffer);
    const rankSheet = wb.getWorksheet("LMS Learner Ranking")!;
    expect(rankSheet.getCell("B2").value).toBe("'=MaliciousName");

    const pdfBytes = await exportAnalyticsPdf(ccManager);
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    // 5. Isolated Backup & Restore Verification Drill into clean DB
    const restoreDb = client.db("senu_lms_p3_restored");
    await restoreDb.dropDatabase();
    await applyPhase01Indexes(restoreDb, false);

    const sourceCols = await db.collections();
    const expectedCounts: Record<string, number> = {};
    for (const col of sourceCols) {
      const docs = await col.find({}).toArray();
      expectedCounts[col.collectionName] = docs.length;
      if (docs.length > 0) {
        await restoreDb.collection(col.collectionName).insertMany(docs);
      }
    }

    for (const [colName, count] of Object.entries(expectedCounts)) {
      expect(await restoreDb.collection(colName).countDocuments({})).toBe(count);
    }
    const restoredUser = await restoreDb
      .collection("users")
      .findOne({ lmsId: "LMS-000101" });
    expect(decryptPii(restoredUser!.profile.nicEncrypted)).toBe("199500000101");
  });

  it("measures isolated synthetic load for 260 accounts and 60 concurrent virtual users", async () => {
    const db = client.db("senu_lms_p3_source");
    const now = new Date();
    const syntheticUsers = Array.from({ length: 260 }, (_, i) => ({
      lmsId: `LMS-${String(i + 1).padStart(6, "0")}`,
      username: `benchuser${i + 1}`,
      usernameNormalized: `benchuser${i + 1}`,
      email: `bench${i + 1}@example.invalid`,
      emailNormalized: `bench${i + 1}@example.invalid`,
      status: "ACTIVE",
      role: i % 3 === 0 ? "PARTNER_COORDINATOR" : "EMPLOYEE",
      permissions: ROLE_DEFAULT_PERMISSIONS.EMPLOYEE,
      orgScope: {},
      placement:
        i % 3 === 0
          ? { partnerGroupId: "PARTNER_PROG" }
          : { departmentId: "CALL_CENTER" },
      profile: {
        fullName: `Synthetic User ${i + 1}`,
        nicEncrypted: encryptPii(`199500${String(i + 1).padStart(6, "0")}`),
        nicMasked: "******0001",
        dobEncrypted: encryptPii("1995-01-01"),
        residentialAddressEncrypted: encryptPii("Colombo"),
        mobile: "+94770000000",
        whatsapp: "+94770000000",
      },
      nicBlindIndex: computeNicBlindIndex(`199500${String(i + 1).padStart(6, "0")}`),
      sessionVersion: 1,
      preferredLocale: "en",
      createdAt: now,
      updatedAt: now,
    }));
    await db.collection("users").insertMany(syntheticUsers);

    const latenciesMs: number[] = [];
    let errors = 0;

    // 60 concurrent virtual users performing representative mixed reads
    const vuTasks = Array.from({ length: 60 }, async (_, idx) => {
      const start = performance.now();
      try {
        if (idx % 6 === 0) {
          await getScopedManagementAnalytics(SUPER_ADMIN);
        } else {
          await db
            .collection("users")
            .findOne({ usernameNormalized: `benchuser${(idx % 260) + 1}` });
        }
      } catch {
        errors += 1;
      } finally {
        latenciesMs.push(performance.now() - start);
      }
    });

    await Promise.all(vuTasks);
    latenciesMs.sort((a, b) => a - b);
    const p50 = Number(latenciesMs[Math.floor(latenciesMs.length * 0.5)].toFixed(2));
    const p95 = Number(latenciesMs[Math.floor(latenciesMs.length * 0.95)].toFixed(2));

    console.log(
      `[LOAD BENCHMARK 260-users / 60-VU] p50=${p50}ms p95=${p95}ms errors=${errors}/60`
    );

    expect(errors).toBe(0);
    expect(p95).toBeLessThan(2000);
  });
});
