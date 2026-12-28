/**
 * TEST ONLY Synthetic Seed Script for SENU Training Academy.
 * Refuses to run in production or when ALLOW_TEST_SEED !== "true".
 * Contains ZERO real Senu employee PII, rates, SOPs, or exam answers.
 */
import { getDb, nextSequence, formatLmsId } from "../src/lib/db";
import { applyPhase01Indexes } from "../src/lib/migrations";
import {
  computeNicBlindIndex,
  encryptPii,
  hashPassword,
  maskNic,
  normalizeEmail,
  normalizeUsername,
} from "../src/lib/crypto";
import { ROLE_DEFAULT_PERMISSIONS, type RoleCode } from "../src/modules/rbac/types";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.ALLOW_TEST_SEED !== "true") {
    console.error(
      "REFUSED: db:seed:test only runs in non-production with ALLOW_TEST_SEED=true."
    );
    process.exit(1);
  }

  const db = await getDb();
  await applyPhase01Indexes(db, false);
  const now = new Date();

  // 1. Seed initial configurable org taxonomy (TEST ONLY)
  await db.collection("departments").updateOne(
    { code: "CALL_CENTER" },
    {
      $setOnInsert: {
        code: "CALL_CENTER",
        name: { en: "Call Center", si: "ඇමතුම් මධ්‍යස්ථානය", ta: "அழைப்பு மையம்" },
        sortOrder: 1,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  await db.collection("partnerGroups").updateOne(
    { code: "PARTNER_PROG" },
    {
      $setOnInsert: {
        code: "PARTNER_PROG",
        name: {
          en: "Partner Programme Booking Coordinators",
          si: "හවුල්කාර වැඩසටහන් වෙන්කිරීම් සම්බන්ධීකාරකවරු",
          ta: "கூட்டாளர் திட்ட முன்பதிவு ஒருங்கிணைப்பாளர்கள்",
        },
        sortOrder: 1,
        active: true,
        liveClassLanguage: "si",
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  // 2. Seed TEST ONLY synthetic accounts (demo password clearly marked for local dev only)
  const demoPasswordHash = await hashPassword("SenuTest@2026");
  const testUsers: Array<{
    email: string;
    username: string;
    fullName: string;
    nic: string;
    role: RoleCode;
  }> = [
    {
      email: "superadmin.test@example.invalid",
      username: "test_superadmin",
      fullName: "[TEST ONLY] Super Admin",
      nic: "199000000001",
      role: "SUPER_ADMIN",
    },
    {
      email: "admin.test@example.invalid",
      username: "test_admin",
      fullName: "[TEST ONLY] Academy Admin",
      nic: "199000000002",
      role: "ADMIN",
    },
    {
      email: "supervisor.test@example.invalid",
      username: "test_supervisor",
      fullName: "[TEST ONLY] Call Center Supervisor",
      nic: "199000000003",
      role: "SUPERVISOR",
    },
    {
      email: "management.test@example.invalid",
      username: "test_management",
      fullName: "[TEST ONLY] Management Viewer",
      nic: "199000000004",
      role: "MANAGEMENT",
    },
    {
      email: "learner.test@example.invalid",
      username: "test_learner",
      fullName: "[TEST ONLY] Call Center Learner",
      nic: "199000000005",
      role: "EMPLOYEE",
    },
  ];

  for (const u of testUsers) {
    const emailNormalized = normalizeEmail(u.email);
    const exists = await db.collection("users").findOne({ emailNormalized });
    if (!exists) {
      const seq = await nextSequence("lms_id");
      const lmsId = formatLmsId(seq);
      await db.collection("users").insertOne({
        lmsId,
        username: u.username,
        usernameNormalized: normalizeUsername(u.username),
        email: u.email,
        emailNormalized,
        status: "ACTIVE",
        role: u.role,
        permissions: ROLE_DEFAULT_PERMISSIONS[u.role],
        orgScope: u.role === "SUPER_ADMIN" || u.role === "ADMIN" ? { global: true } : { departmentIds: ["CALL_CENTER"] },
        placement: { departmentId: "CALL_CENTER" },
        profile: {
          fullName: u.fullName,
          nicEncrypted: encryptPii(u.nic),
          nicMasked: maskNic(u.nic),
          dobEncrypted: encryptPii("1990-01-01"),
          residentialAddressEncrypted: encryptPii("[TEST ONLY] Colombo, Sri Lanka"),
          mobile: "+94770000000",
          whatsapp: "+94770000000",
        },
        nicBlindIndex: computeNicBlindIndex(u.nic),
        passwordHash: demoPasswordHash,
        sessionVersion: 1,
        preferredLocale: "en",
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // 3. Seed TEST ONLY generic course shells
  await db.collection("courses").updateOne(
    { code: "TEST-CC-001" },
    {
      $setOnInsert: {
        code: "TEST-CC-001",
        title: {
          en: "[TEST ONLY] Call Center Orientation Shell",
          si: "[TEST ONLY] ඇමතුම් මධ්‍යස්ථාන හඳුන්වාදීම",
          ta: "[TEST ONLY] அழைப்பு மைய அறிமுகம்",
        },
        description: {
          en: "Synthetic placeholder course shell awaiting Senu-approved training materials.",
          si: "සෙනු අනුමත පුහුණු ද්‍රව්‍ය සඳහා වෙන්කළ ආදර්ශ පාඨමාලාවකි.",
        },
        targetAudience: "CALL_CENTER",
        prerequisites: [],
        isTestPlaceholder: true,
        status: "PUBLISHED",
        latestVersionNumber: 1,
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
        createdBy: "SYSTEM_TEST_SEED",
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  console.log("TEST ONLY seed completed successfully.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Test seed failed:", err);
  process.exit(1);
});
