import { z } from "zod";
import { isValidSriLankanNic } from "@/lib/crypto";

const phoneRegex = /^\+?[0-9\s\-()]{9,18}$/;

export const passwordPolicySchema = z
  .string()
  .min(10, "Password must be at least 10 characters long.")
  .max(128, "Password must not exceed 128 characters.")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
  .regex(/[a-z]/, "Password must include at least one lowercase letter.")
  .regex(/[0-9]/, "Password must include at least one number.");

/**
 * Strict self-registration schema: exact 8 mandatory personal fields + requestedUserType.
 * Rejects any unexpected fields (e.g., role escalation attempts).
 */
export const registrationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    nic: z
      .string()
      .trim()
      .refine(isValidSriLankanNic, "Invalid Sri Lankan NIC format (9 digits + V/X or 12 digits)."),
    dob: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD.")
      .refine((val) => {
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return false;
        const ageYears = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
        return ageYears >= 16 && ageYears <= 95;
      }, "Date of birth must represent a valid age between 16 and 95."),
    profilePhotoFileId: z.string().trim().min(1, "Profile photo is required."),
    mobile: z.string().trim().regex(phoneRegex, "Invalid mobile number."),
    whatsapp: z.string().trim().regex(phoneRegex, "Invalid WhatsApp number."),
    email: z.string().trim().email("Invalid email address.").max(160),
    residentialAddress: z.string().trim().min(5).max(300),
    requestedUserType: z.enum(["EMPLOYEE", "PARTNER_COORDINATOR"]),
  })
  .strict();

export const approveRegistrationSchema = z
  .object({
    role: z.enum([
      "ADMIN",
      "SUPERVISOR",
      "MANAGEMENT",
      "EMPLOYEE",
      "PARTNER_COORDINATOR",
    ]),
    departmentId: z.string().trim().optional(),
    designationId: z.string().trim().optional(),
    employeeLevelId: z.string().trim().optional(),
    teamId: z.string().trim().optional(),
    partnerGroupId: z.string().trim().optional(),
    batchId: z.string().trim().optional(),
    externalId: z.string().trim().max(64).optional(),
    orgScope: z
      .object({
        global: z.boolean().optional(),
        departmentIds: z.array(z.string()).optional(),
        teamIds: z.array(z.string()).optional(),
        partnerGroupIds: z.array(z.string()).optional(),
        batchIds: z.array(z.string()).optional(),
      })
      .optional(),
    extraFields: z.record(z.string(), z.string().max(200)).optional(),
  })
  .strict();

export const rejectRegistrationSchema = z
  .object({
    reason: z.string().trim().min(5, "Rejection reason is required.").max(500),
  })
  .strict();

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(2).max(160),
    password: z.string().min(1).max(128),
  })
  .strict();

export const setupPasswordSchema = z
  .object({
    token: z.string().trim().min(20),
    password: passwordPolicySchema,
  })
  .strict();

export const requestPasswordResetSchema = z
  .object({
    identifier: z.string().trim().min(2).max(160),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(20),
    password: passwordPolicySchema,
  })
  .strict();

export const updateUsernameSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(4)
      .max(40)
      .regex(/^[a-zA-Z0-9._-]+$/, "Username may contain letters, numbers, dot, underscore, or hyphen."),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export const statusChangeSchema = z
  .object({
    reason: z.string().trim().min(3).max(300),
  })
  .strict();
