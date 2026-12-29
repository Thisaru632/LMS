/**
 * One-Time Super Admin Bootstrap Script for SENU Training Academy.
 *
 * Security rules:
 * - Zero built-in default passwords or real admin emails in source code.
 * - Reads operator-supplied environment variables for one-time initialization:
 *     BOOTSTRAP_FULL_NAME, BOOTSTRAP_EMAIL, BOOTSTRAP_NIC,
 *     BOOTSTRAP_MOBILE, BOOTSTRAP_PASSWORD
 * - Refuses to run if ANY SUPER_ADMIN already exists in the database.
 */
import { getDb, nextSequence, formatLmsId } from "../src/lib/db";
import { applyPhase01Indexes } from "../src/lib/migrations";
import {
  computeNicBlindIndex,
  encryptPii,
  hashPassword,
  isValidSriLankanNic,
  maskNic,
  normalizeEmail,
  normalizeNic,
  normalizeUsername,
} from "../src/lib/crypto";
import { passwordPolicySchema } from "../src/modules/identity/schemas";
import { ROLE_DEFAULT_PERMISSIONS } from "../src/modules/rbac/types";
import { writeAuditLog } from "../src/modules/audit/service";

export async function runSuperAdminBootstrap(params: {
  fullName: string;
  email: string;
  nic: string;
  mobile: string;
  password: string;
}) {
  if (!params.fullName || params.fullName.trim().length < 2) {
    throw new Error("BOOTSTRAP_FULL_NAME is required.");
  }
  if (!params.email || !params.email.includes("@")) {
    throw new Error("Valid BOOTSTRAP_EMAIL is required.");
  }
  if (!isValidSriLankanNic(params.nic)) {
    throw new Error("Valid Sri Lankan BOOTSTRAP_NIC is required.");
  }
  passwordPolicySchema.parse(params.password);

  const db = await getDb();
  await applyPhase01Indexes(db, false);

  const existingSuperAdmin = await db
    .collection("users")
    .findOne({ role: "SUPER_ADMIN" });
  if (existingSuperAdmin) {
    throw new Error(
      "Bootstrap refused: a SUPER_ADMIN account already exists. Use the Admin UI to manage additional roles."
    );
  }

  const seq = await nextSequence("lms_id");
  const lmsId = formatLmsId(seq);
  const username = lmsId.toLowerCase().replace("-", "");
  const emailNormalized = normalizeEmail(params.email);
  const nicNorm = normalizeNic(params.nic);
  const passwordHash = await hashPassword(params.password);
  const now = new Date();

  const res = await db.collection("users").insertOne({
    lmsId,
    username,
    usernameNormalized: normalizeUsername(username),
    email: params.email.trim(),
    emailNormalized,
    status: "ACTIVE",
    role: "SUPER_ADMIN",
    permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
    orgScope: { global: true },
    placement: {},
    profile: {
      fullName: params.fullName.trim(),
      nicEncrypted: encryptPii(nicNorm),
      nicMasked: maskNic(nicNorm),
      dobEncrypted: encryptPii("1980-01-01"),
      residentialAddressEncrypted: encryptPii("Configured via Bootstrap"),
      mobile: params.mobile.trim(),
      whatsapp: params.mobile.trim(),
    },
    nicBlindIndex: computeNicBlindIndex(nicNorm),
    passwordHash,
    sessionVersion: 1,
    preferredLocale: "en",
    createdAt: now,
    updatedAt: now,
  });

  const userId = res.insertedId.toHexString();
  await writeAuditLog({
    actorId: userId,
    actorRole: "SUPER_ADMIN",
    action: "system.super_admin_bootstrapped",
    resourceType: "user",
    resourceId: userId,
    metadata: { lmsId },
  });

  return { userId, lmsId, username };
}

if (require.main === module) {
  runSuperAdminBootstrap({
    fullName: process.env.BOOTSTRAP_FULL_NAME ?? "",
    email: process.env.BOOTSTRAP_EMAIL ?? "",
    nic: process.env.BOOTSTRAP_NIC ?? "",
    mobile: process.env.BOOTSTRAP_MOBILE ?? "+94700000000",
    password: process.env.BOOTSTRAP_PASSWORD ?? "",
  })
    .then((res) => {
      console.log(`Super Admin bootstrapped successfully: LMS ID=${res.lmsId}, username=${res.username}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Bootstrap failed:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
