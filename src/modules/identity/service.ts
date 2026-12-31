import { ObjectId } from "mongodb";
import { getCollection, nextSequence, formatLmsId } from "@/lib/db";
import {
  computeNicBlindIndex,
  decryptPii,
  encryptPii,
  generateOpaqueToken,
  hashPassword,
  maskNic,
  normalizeEmail,
  normalizeNic,
  normalizeUsername,
  sha256Hex,
  verifyPassword,
  type EncryptedField,
} from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { sendEmail } from "@/lib/email";
import { writeAuditLog } from "@/modules/audit/service";
import {
  AuthError,
  assertPermission,
} from "@/modules/rbac/guard";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AuthActor,
  type OrgScope,
  type Permission,
  type RoleCode,
} from "@/modules/rbac/types";
import type { z } from "zod";
import type {
  approveRegistrationSchema,
  registrationSchema,
} from "./schemas";

export type UserStatus =
  | "APPROVED_PENDING_SETUP"
  | "ACTIVE"
  | "SUSPENDED"
  | "ARCHIVED";

export interface UserDoc {
  _id?: ObjectId;
  lmsId: string;
  username: string;
  usernameNormalized: string;
  email: string;
  emailNormalized: string;
  externalId?: string;
  status: UserStatus;
  role: RoleCode;
  permissions: Permission[];
  orgScope: OrgScope;
  placement: {
    departmentId?: string;
    designationId?: string;
    employeeLevelId?: string;
    teamId?: string;
    partnerGroupId?: string;
    batchId?: string;
  };
  profile: {
    fullName: string;
    nicEncrypted: EncryptedField;
    nicMasked: string;
    dobEncrypted: EncryptedField;
    residentialAddressEncrypted: EncryptedField;
    profilePhotoFileId?: string;
    mobile: string;
    whatsapp: string;
    extraFields?: Record<string, string>;
  };
  nicBlindIndex: string;
  passwordHash?: string;
  sessionVersion: number;
  preferredLocale: "en" | "si" | "ta";
  createdAt: Date;
  updatedAt: Date;
}

export interface RegistrationRequestDoc {
  _id?: ObjectId;
  fullName: string;
  nicEncrypted: EncryptedField;
  nicMasked: string;
  nicBlindIndex: string;
  dobEncrypted: EncryptedField;
  residentialAddressEncrypted: EncryptedField;
  profilePhotoFileId: string;
  mobile: string;
  whatsapp: string;
  email: string;
  emailNormalized: string;
  requestedUserType: "EMPLOYEE" | "PARTNER_COORDINATOR";
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewedBy?: string;
  reviewedAt?: Date;
  rejectionReason?: string;
  approvedUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface SessionDoc {
  _id?: ObjectId;
  tokenHash: string;
  userId: string;
  sessionVersion: number;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
  ipHash?: string;
  userAgent?: string;
}

interface AuthTokenDoc {
  _id?: ObjectId;
  type: "setup" | "reset";
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  usedAt?: Date | null;
  createdAt: Date;
}

export async function submitRegistration(
  input: z.infer<typeof registrationSchema>
) {
  const emailNormalized = normalizeEmail(input.email);
  const nicNorm = normalizeNic(input.nic);
  const nicBlindIndex = computeNicBlindIndex(nicNorm);

  const [usersCol, regCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<RegistrationRequestDoc>("registrationRequests"),
  ]);

  const [existingUser, existingPending] = await Promise.all([
    usersCol.findOne({
      $or: [{ emailNormalized }, { nicBlindIndex }],
    }),
    regCol.findOne({
      status: "PENDING",
      $or: [{ emailNormalized }, { nicBlindIndex }],
    }),
  ]);

  if (existingUser || existingPending) {
    throw new AuthError(
      "An account or pending registration with this email or NIC already exists. Duplicate profiles are not merged automatically; please contact an Admin.",
      409,
      "DUPLICATE_IDENTITY"
    );
  }

  const now = new Date();
  const doc: RegistrationRequestDoc = {
    fullName: input.fullName,
    nicEncrypted: encryptPii(nicNorm),
    nicMasked: maskNic(nicNorm),
    nicBlindIndex,
    dobEncrypted: encryptPii(input.dob),
    residentialAddressEncrypted: encryptPii(input.residentialAddress),
    profilePhotoFileId: input.profilePhotoFileId,
    mobile: input.mobile,
    whatsapp: input.whatsapp,
    email: input.email.trim(),
    emailNormalized,
    requestedUserType: input.requestedUserType,
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
  };

  const result = await regCol.insertOne(doc);
  return {
    id: result.insertedId.toHexString(),
    status: doc.status,
    email: doc.email,
    nicMasked: doc.nicMasked,
    requestedUserType: doc.requestedUserType,
    createdAt: doc.createdAt,
  };
}

export async function listRegistrations(
  actor: AuthActor,
  options: { status?: "PENDING" | "APPROVED" | "REJECTED"; page?: number; limit?: number } = {}
) {
  assertPermission(actor, "registrations:read");
  const regCol = await getCollection<RegistrationRequestDoc>("registrationRequests");
  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));

  const [docs, total] = await Promise.all([
    regCol
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    regCol.countDocuments(filter),
  ]);

  return {
    items: docs.map((d) => ({
      id: d._id!.toHexString(),
      fullName: d.fullName,
      nicMasked: d.nicMasked,
      email: d.email,
      mobile: d.mobile,
      whatsapp: d.whatsapp,
      requestedUserType: d.requestedUserType,
      profilePhotoFileId: d.profilePhotoFileId,
      status: d.status,
      rejectionReason: d.rejectionReason,
      createdAt: d.createdAt,
      reviewedAt: d.reviewedAt,
    })),
    total,
    page,
    limit,
  };
}

export async function approveRegistration(
  actor: AuthActor,
  registrationId: string,
  input: z.infer<typeof approveRegistrationSchema>
) {
  assertPermission(actor, "registrations:approve");

  if (!ObjectId.isValid(registrationId)) {
    throw new AuthError("Invalid registration ID.", 400, "INVALID_ID");
  }

  const [regCol, usersCol, tokensCol] = await Promise.all([
    getCollection<RegistrationRequestDoc>("registrationRequests"),
    getCollection<UserDoc>("users"),
    getCollection<AuthTokenDoc>("authTokens"),
  ]);

  const reg = await regCol.findOne({ _id: new ObjectId(registrationId) });
  if (!reg) {
    throw new AuthError("Registration request not found.", 404, "NOT_FOUND");
  }
  if (reg.status !== "PENDING") {
    throw new AuthError(
      `Registration request is already ${reg.status}.`,
      409,
      "INVALID_STATE"
    );
  }

  // Re-check duplicates before creating user
  const dup = await usersCol.findOne({
    $or: [
      { emailNormalized: reg.emailNormalized },
      { nicBlindIndex: reg.nicBlindIndex },
    ],
  });
  if (dup) {
    throw new AuthError(
      "A user with this email or NIC already exists.",
      409,
      "DUPLICATE_IDENTITY"
    );
  }

  // Atomic, concurrency-safe LMS ID & default username
  const seq = await nextSequence("lms_id");
  const lmsId = formatLmsId(seq);
  const username = lmsId.toLowerCase().replace("-", "");
  const usernameNormalized = normalizeUsername(username);
  const now = new Date();

  const userDoc: UserDoc = {
    lmsId,
    username,
    usernameNormalized,
    email: reg.email,
    emailNormalized: reg.emailNormalized,
    externalId: input.externalId,
    status: "APPROVED_PENDING_SETUP",
    role: input.role,
    permissions: [...ROLE_DEFAULT_PERMISSIONS[input.role]],
    orgScope: input.orgScope ?? {},
    placement: {
      departmentId: input.departmentId,
      designationId: input.designationId,
      employeeLevelId: input.employeeLevelId,
      teamId: input.teamId,
      partnerGroupId: input.partnerGroupId,
      batchId: input.batchId,
    },
    profile: {
      fullName: reg.fullName,
      nicEncrypted: reg.nicEncrypted,
      nicMasked: reg.nicMasked,
      dobEncrypted: reg.dobEncrypted,
      residentialAddressEncrypted: reg.residentialAddressEncrypted,
      profilePhotoFileId: reg.profilePhotoFileId,
      mobile: reg.mobile,
      whatsapp: reg.whatsapp,
      extraFields: input.extraFields,
    },
    nicBlindIndex: reg.nicBlindIndex,
    sessionVersion: 1,
    preferredLocale: "en",
    createdAt: now,
    updatedAt: now,
  };

  const insertedUser = await usersCol.insertOne(userDoc);
  const userId = insertedUser.insertedId.toHexString();

  await regCol.updateOne(
    { _id: reg._id },
    {
      $set: {
        status: "APPROVED",
        reviewedBy: actor.userId,
        reviewedAt: now,
        approvedUserId: userId,
        updatedAt: now,
      },
    }
  );

  // Single-use expiring password setup token (48 hours)
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(now.getTime() + 48 * 3600 * 1000);
  await tokensCol.insertOne({
    type: "setup",
    tokenHash,
    userId,
    expiresAt,
    usedAt: null,
    createdAt: now,
  });

  const env = getEnv();
  const setupUrl = `${env.APP_BASE_URL}/en/auth/setup-password?token=${encodeURIComponent(rawToken)}`;

  await sendEmail({
    to: reg.email,
    subject: "SENU Learning Academy — Complete Your Account Setup",
    template: "password_setup",
    text: `Hello ${reg.fullName},\n\nYour SENU Learning Academy registration has been approved.\nLMS ID: ${lmsId}\nUsername: ${username}\n\nSet your password using this single-use link (expires in 48 hours):\n${setupUrl}\n`,
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; border: 1px solid #dbe4ec; border-radius: 12px; overflow: hidden;">
        <div style="background: #0b4f6c; color: #ffffff; padding: 20px 24px;">
          <h1 style="margin: 0; font-size: 18px;">SENU Learning Academy</h1>
          <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Senu Cabs &amp; Tours</p>
        </div>
        <div style="padding: 24px;">
          <p style="margin-top: 0;">Hello <strong>${reg.fullName}</strong>,</p>
          <p>Your registration for <strong>SENU Learning Academy</strong> has been approved.</p>
          <div style="background: #f4f7f9; border: 1px solid #dbe4ec; border-radius: 8px; padding: 12px 16px; margin: 16px 0; font-size: 14px;">
            <div><strong>LMS ID:</strong> ${lmsId}</div>
            <div style="margin-top: 4px;"><strong>Username:</strong> ${username}</div>
          </div>
          <p>Click the button below to create your password and activate your account (this single-use link expires in 48 hours):</p>
          <p style="margin: 22px 0;">
            <a href="${setupUrl}" style="display: inline-block; background: #0f9d76; color: #ffffff; text-decoration: none; font-weight: 600; padding: 11px 22px; border-radius: 8px;">Set My Password</a>
          </p>
          <p style="font-size: 12px; color: #475569; word-break: break-all;">If the button does not work, copy and paste this link into your browser:<br />${setupUrl}</p>
        </div>
      </div>
    `,
  });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "registration.approved",
    resourceType: "user",
    resourceId: userId,
    metadata: {
      registrationId,
      lmsId,
      assignedRole: input.role,
      placement: userDoc.placement,
    },
  });

  return {
    userId,
    lmsId,
    username,
    status: userDoc.status,
    role: userDoc.role,
  };
}

export async function rejectRegistration(
  actor: AuthActor,
  registrationId: string,
  reason: string
) {
  assertPermission(actor, "registrations:approve");
  if (!ObjectId.isValid(registrationId)) {
    throw new AuthError("Invalid registration ID.", 400, "INVALID_ID");
  }
  const regCol = await getCollection<RegistrationRequestDoc>("registrationRequests");
  const reg = await regCol.findOne({ _id: new ObjectId(registrationId) });
  if (!reg) throw new AuthError("Registration request not found.", 404, "NOT_FOUND");
  if (reg.status !== "PENDING") {
    throw new AuthError(`Registration request is already ${reg.status}.`, 409, "INVALID_STATE");
  }

  const now = new Date();
  await regCol.updateOne(
    { _id: reg._id },
    {
      $set: {
        status: "REJECTED",
        reviewedBy: actor.userId,
        reviewedAt: now,
        rejectionReason: reason,
        updatedAt: now,
      },
    }
  );

  await sendEmail({
    to: reg.email,
    subject: "SENU Learning Academy — Registration Update",
    template: "registration_rejected",
    text: `Hello ${reg.fullName},\n\nYour registration request could not be approved at this time.\nReason: ${reason}\n`,
  });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "registration.rejected",
    resourceType: "registrationRequest",
    resourceId: registrationId,
    reason,
  });

  return { id: registrationId, status: "REJECTED" as const };
}

export async function completePasswordSetup(rawToken: string, newPassword: string) {
  const tokenHash = sha256Hex(rawToken);
  const [tokensCol, usersCol] = await Promise.all([
    getCollection<AuthTokenDoc>("authTokens"),
    getCollection<UserDoc>("users"),
  ]);

  const now = new Date();
  const tokenDoc = await tokensCol.findOneAndUpdate(
    {
      type: "setup",
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  );

  if (!tokenDoc) {
    throw new AuthError(
      "Password setup link is invalid, already used, or expired.",
      400,
      "INVALID_TOKEN"
    );
  }

  const passwordHash = await hashPassword(newPassword);
  const userId = new ObjectId(tokenDoc.userId);
  const updated = await usersCol.findOneAndUpdate(
    { _id: userId, status: "APPROVED_PENDING_SETUP" },
    {
      $set: {
        passwordHash,
        status: "ACTIVE",
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new AuthError("Account is not eligible for password setup.", 400, "INVALID_STATE");
  }

  await writeAuditLog({
    actorId: tokenDoc.userId,
    actorRole: updated.role,
    action: "auth.password_setup_completed",
    resourceType: "user",
    resourceId: tokenDoc.userId,
  });

  return { userId: tokenDoc.userId, status: "ACTIVE" as const };
}

export async function loginWithCredentials(
  identifier: string,
  password: string,
  meta: { ip?: string; userAgent?: string } = {}
) {
  const norm = identifier.trim().toLowerCase();
  const [usersCol, sessionsCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<SessionDoc>("sessions"),
  ]);

  const user = await usersCol.findOne({
    $or: [{ emailNormalized: norm }, { usernameNormalized: norm }],
  });

  if (!user || !user.passwordHash || user.status !== "ACTIVE") {
    throw new AuthError("Invalid credentials or account not active.", 401, "INVALID_CREDENTIALS");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new AuthError("Invalid credentials or account not active.", 401, "INVALID_CREDENTIALS");
  }

  const env = getEnv();
  const now = new Date();
  const rawSessionToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawSessionToken);
  const expiresAt = new Date(
    now.getTime() + env.SESSION_ABSOLUTE_TIMEOUT_HOURS * 3600 * 1000
  );

  const sessionRes = await sessionsCol.insertOne({
    tokenHash,
    userId: user._id!.toHexString(),
    sessionVersion: user.sessionVersion,
    createdAt: now,
    lastActiveAt: now,
    expiresAt,
    ipHash: meta.ip ? sha256Hex(meta.ip) : undefined,
    userAgent: meta.userAgent?.slice(0, 200),
  });

  const actor: AuthActor = {
    userId: user._id!.toHexString(),
    lmsId: user.lmsId,
    username: user.username,
    email: user.email,
    fullName: user.profile.fullName,
    profilePhotoFileId: user.profile.profilePhotoFileId,
    role: user.role,
    permissions: user.permissions,
    orgScope: user.orgScope,
    sessionId: sessionRes.insertedId.toHexString(),
    sessionVersion: user.sessionVersion,
  };

  return { rawSessionToken, actor, expiresAt };
}

export async function validateSession(rawSessionToken: string): Promise<AuthActor | null> {
  if (!rawSessionToken) return null;
  const tokenHash = sha256Hex(rawSessionToken);
  const [sessionsCol, usersCol] = await Promise.all([
    getCollection<SessionDoc>("sessions"),
    getCollection<UserDoc>("users"),
  ]);

  const now = new Date();
  const session = await sessionsCol.findOne({
    tokenHash,
    expiresAt: { $gt: now },
  });
  if (!session) return null;

  const env = getEnv();
  const idleLimitMs = env.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000;
  if (now.getTime() - session.lastActiveAt.getTime() > idleLimitMs) {
    await sessionsCol.deleteOne({ _id: session._id });
    return null;
  }

  const user = await usersCol.findOne({ _id: new ObjectId(session.userId) });
  if (
    !user ||
    user.status !== "ACTIVE" ||
    user.sessionVersion !== session.sessionVersion
  ) {
    await sessionsCol.deleteOne({ _id: session._id });
    return null;
  }

  // Refresh idle activity timestamp
  await sessionsCol.updateOne({ _id: session._id }, { $set: { lastActiveAt: now } });

  return {
    userId: user._id!.toHexString(),
    lmsId: user.lmsId,
    username: user.username,
    email: user.email,
    fullName: user.profile.fullName,
    profilePhotoFileId: user.profile.profilePhotoFileId,
    role: user.role,
    permissions: user.permissions,
    orgScope: user.orgScope,
    sessionId: session._id!.toHexString(),
    sessionVersion: user.sessionVersion,
  };
}

export async function logoutSession(rawSessionToken: string) {
  if (!rawSessionToken) return;
  const sessionsCol = await getCollection<SessionDoc>("sessions");
  await sessionsCol.deleteOne({ tokenHash: sha256Hex(rawSessionToken) });
}

export async function requestPasswordReset(identifier: string) {
  const norm = identifier.trim().toLowerCase();
  const [usersCol, tokensCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<AuthTokenDoc>("authTokens"),
  ]);

  const user = await usersCol.findOne({
    status: "ACTIVE",
    $or: [{ emailNormalized: norm }, { usernameNormalized: norm }],
  });

  // Always return generic response to prevent account enumeration
  if (!user) return { ok: true };

  const now = new Date();
  const rawToken = generateOpaqueToken(32);
  await tokensCol.insertOne({
    type: "reset",
    tokenHash: sha256Hex(rawToken),
    userId: user._id!.toHexString(),
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000), // 1 hour
    usedAt: null,
    createdAt: now,
  });

  const env = getEnv();
  const resetUrl = `${env.APP_BASE_URL}/en/auth/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: user.email,
    subject: "SENU Learning Academy — Password Reset Request",
    template: "password_reset",
    text: `Hello ${user.profile.fullName},\n\nUse this single-use link to reset your password (expires in 1 hour):\n${resetUrl}\n`,
  });

  return { ok: true };
}

export async function completePasswordReset(rawToken: string, newPassword: string) {
  const tokenHash = sha256Hex(rawToken);
  const [tokensCol, usersCol, sessionsCol] = await Promise.all([
    getCollection<AuthTokenDoc>("authTokens"),
    getCollection<UserDoc>("users"),
    getCollection<SessionDoc>("sessions"),
  ]);

  const now = new Date();
  const tokenDoc = await tokensCol.findOneAndUpdate(
    {
      type: "reset",
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  );

  if (!tokenDoc) {
    throw new AuthError("Reset link is invalid, already used, or expired.", 400, "INVALID_TOKEN");
  }

  const passwordHash = await hashPassword(newPassword);
  const userIdObj = new ObjectId(tokenDoc.userId);
  const updated = await usersCol.findOneAndUpdate(
    { _id: userIdObj, status: "ACTIVE" },
    {
      $set: { passwordHash, updatedAt: now },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new AuthError("Account is not active.", 400, "INVALID_STATE");
  }

  await sessionsCol.deleteMany({ userId: tokenDoc.userId });

  await writeAuditLog({
    actorId: tokenDoc.userId,
    actorRole: updated.role,
    action: "auth.password_reset_completed",
    resourceType: "user",
    resourceId: tokenDoc.userId,
  });

  return { ok: true };
}

export async function suspendUser(
  actor: AuthActor,
  targetUserId: string,
  reason: string
) {
  assertPermission(actor, "users:manage");
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  if (actor.userId === targetUserId) {
    throw new AuthError("You cannot suspend your own account.", 400, "SELF_ACTION");
  }

  const [usersCol, sessionsCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<SessionDoc>("sessions"),
  ]);

  const now = new Date();
  const updated = await usersCol.findOneAndUpdate(
    { _id: new ObjectId(targetUserId) },
    {
      $set: { status: "SUSPENDED", updatedAt: now },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: "after" }
  );

  if (!updated) throw new AuthError("User not found.", 404, "NOT_FOUND");

  // Immediately revoke all existing sessions
  await sessionsCol.deleteMany({ userId: targetUserId });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.suspended",
    resourceType: "user",
    resourceId: targetUserId,
    reason,
  });

  return { userId: targetUserId, status: "SUSPENDED" as const };
}

export async function reactivateUser(
  actor: AuthActor,
  targetUserId: string,
  reason: string
) {
  assertPermission(actor, "users:manage");
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  const usersCol = await getCollection<UserDoc>("users");
  const now = new Date();
  const updated = await usersCol.findOneAndUpdate(
    { _id: new ObjectId(targetUserId), status: "SUSPENDED" },
    { $set: { status: "ACTIVE", updatedAt: now } },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new AuthError("Suspended user not found.", 404, "NOT_FOUND");
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.reactivated",
    resourceType: "user",
    resourceId: targetUserId,
    reason,
  });

  return { userId: targetUserId, status: "ACTIVE" as const };
}

export async function updateUsername(
  actor: AuthActor,
  targetUserId: string,
  newUsername: string,
  reason: string
) {
  assertPermission(actor, "users:manage");
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  const usernameNormalized = normalizeUsername(newUsername);
  const usersCol = await getCollection<UserDoc>("users");

  const dup = await usersCol.findOne({
    usernameNormalized,
    _id: { $ne: new ObjectId(targetUserId) },
  });
  if (dup) {
    throw new AuthError("Username is already in use.", 409, "DUPLICATE_USERNAME");
  }

  const updated = await usersCol.findOneAndUpdate(
    { _id: new ObjectId(targetUserId) },
    { $set: { username: newUsername.trim(), usernameNormalized, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw new AuthError("User not found.", 404, "NOT_FOUND");

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.username_changed",
    resourceType: "user",
    resourceId: targetUserId,
    reason,
    metadata: { newUsername: updated.username },
  });

  return { userId: targetUserId, username: updated.username };
}

export async function adminResetUserPassword(
  actor: AuthActor,
  targetUserId: string,
  newPassword: string,
  reason = "Admin password reset"
) {
  if (actor.role !== "SUPER_ADMIN") {
    throw new AuthError("Only Super Admin can directly change user passwords.", 403, "FORBIDDEN");
  }
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  const trimmed = newPassword.trim();
  if (trimmed.length < 4 || trimmed.length > 128) {
    throw new AuthError("Password must be between 4 and 128 characters.", 400, "WEAK_PASSWORD");
  }

  const [usersCol, sessionsCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<SessionDoc>("sessions"),
  ]);

  const target = await usersCol.findOne({ _id: new ObjectId(targetUserId) });
  if (!target) throw new AuthError("User not found.", 404, "NOT_FOUND");

  const passwordHash = await hashPassword(trimmed);
  const now = new Date();
  const nextStatus =
    target.status === "APPROVED_PENDING_SETUP" ? "ACTIVE" : target.status;

  await usersCol.updateOne(
    { _id: target._id },
    {
      $set: {
        passwordHash,
        status: nextStatus,
        updatedAt: now,
      },
      $inc: { sessionVersion: 1 },
    }
  );

  // Revoke existing sessions for the target user (unless changing own password)
  if (actor.userId !== targetUserId) {
    await sessionsCol.deleteMany({ userId: targetUserId });
  }

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.password_admin_changed",
    resourceType: "user",
    resourceId: targetUserId,
    reason,
  });

  return { userId: targetUserId, status: nextStatus };
}

export async function deleteUserAccount(
  actor: AuthActor,
  targetUserId: string,
  reason = "Deleted by Super Admin"
) {
  if (actor.role !== "SUPER_ADMIN") {
    throw new AuthError("Only Super Admin can delete user accounts.", 403, "FORBIDDEN");
  }
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  if (actor.userId === targetUserId) {
    throw new AuthError("You cannot delete your own account.", 400, "SELF_ACTION");
  }

  const [usersCol, sessionsCol] = await Promise.all([
    getCollection<UserDoc>("users"),
    getCollection<SessionDoc>("sessions"),
  ]);

  const target = await usersCol.findOne({ _id: new ObjectId(targetUserId) });
  if (!target) throw new AuthError("User not found.", 404, "NOT_FOUND");

  await sessionsCol.deleteMany({ userId: targetUserId });
  await usersCol.deleteOne({ _id: target._id });

  await writeAuditLog({
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.deleted",
    resourceType: "user",
    resourceId: targetUserId,
    reason,
    metadata: { lmsId: target.lmsId, role: target.role },
  });

  return { deleted: true, userId: targetUserId };
}

export async function listUsersMasked(
  actor: AuthActor,
  options: { status?: UserStatus; role?: RoleCode; page?: number; limit?: number } = {}
) {
  assertPermission(actor, "users:read");
  const usersCol = await getCollection<UserDoc>("users");
  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  if (options.role) filter.role = options.role;

  // Enforce org scope for non-global roles
  if (actor.role !== "SUPER_ADMIN" && !actor.orgScope.global) {
    const scopeOr: Record<string, unknown>[] = [];
    if (actor.orgScope.departmentIds?.length) {
      scopeOr.push({ "placement.departmentId": { $in: actor.orgScope.departmentIds } });
    }
    if (actor.orgScope.partnerGroupIds?.length) {
      scopeOr.push({ "placement.partnerGroupId": { $in: actor.orgScope.partnerGroupIds } });
    }
    if (actor.orgScope.teamIds?.length) {
      scopeOr.push({ "placement.teamId": { $in: actor.orgScope.teamIds } });
    }
    if (actor.orgScope.batchIds?.length) {
      scopeOr.push({ "placement.batchId": { $in: actor.orgScope.batchIds } });
    }
    if (scopeOr.length === 0) {
      return { items: [], total: 0, page: 1, limit: 20 };
    }
    filter.$or = scopeOr;
  }

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));

  const [docs, total] = await Promise.all([
    usersCol
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    usersCol.countDocuments(filter),
  ]);

  const canReadFullPii =
    actor.role === "SUPER_ADMIN" || actor.permissions.includes("pii:read");

  return {
    items: docs.map((u) => {
      let nicFull: string | undefined;
      if (canReadFullPii && u.profile.nicEncrypted) {
        try {
          nicFull = decryptPii(u.profile.nicEncrypted);
        } catch {
          nicFull = u.profile.nicMasked;
        }
      }
      return {
        id: u._id!.toHexString(),
        lmsId: u.lmsId,
        username: u.username,
        email: u.email,
        externalId: u.externalId,
        fullName: u.profile.fullName,
        nicMasked: u.profile.nicMasked,
        nic: nicFull,
        profilePhotoFileId: u.profile.profilePhotoFileId,
        mobile: u.profile.mobile,
        role: u.role,
        status: u.status,
        hasPassword: Boolean(u.passwordHash),
        placement: u.placement,
        createdAt: u.createdAt,
      };
    }),
    total,
    page,
    limit,
  };
}

export async function getUserSensitivePii(
  actor: AuthActor,
  targetUserId: string
) {
  const isSelf = actor.userId === targetUserId;
  if (!isSelf) {
    assertPermission(actor, "pii:read");
  }
  if (!ObjectId.isValid(targetUserId)) {
    throw new AuthError("Invalid user ID.", 400, "INVALID_ID");
  }
  const usersCol = await getCollection<UserDoc>("users");
  const user = await usersCol.findOne({ _id: new ObjectId(targetUserId) });
  if (!user) throw new AuthError("User not found.", 404, "NOT_FOUND");

  if (!isSelf) {
    await writeAuditLog({
      actorId: actor.userId,
      actorRole: actor.role,
      action: "pii.viewed",
      resourceType: "user",
      resourceId: targetUserId,
    });
  }

  return {
    id: user._id!.toHexString(),
    lmsId: user.lmsId,
    fullName: user.profile.fullName,
    nic: decryptPii(user.profile.nicEncrypted),
    dob: decryptPii(user.profile.dobEncrypted),
    residentialAddress: decryptPii(user.profile.residentialAddressEncrypted),
    mobile: user.profile.mobile,
    whatsapp: user.profile.whatsapp,
    email: user.email,
  };
}
