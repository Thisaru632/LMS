import { z } from "zod";

const DEV_FALLBACK_PII_KEY =
  "0000000000000000000000000000000000000000000000000000000000000000";
const DEV_FALLBACK_NIC_KEY =
  "1111111111111111111111111111111111111111111111111111111111111111";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  APP_TIMEZONE: z.string().default("Asia/Colombo"),
  MONGODB_URI: z.string().optional(),
  MONGODB_DB_NAME: z.string().default("senu_lms_dev"),
  PII_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "PII_ENCRYPTION_KEY must be 64 hex chars (32 bytes)")
    .default(DEV_FALLBACK_PII_KEY),
  NIC_INDEX_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "NIC_INDEX_KEY must be 64 hex chars (32 bytes)")
    .default(DEV_FALLBACK_NIC_KEY),
  SESSION_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  SESSION_ABSOLUTE_TIMEOUT_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  STORAGE_ADAPTER: z.enum(["mongodb_gridfs", "dev_local", "r2_s3"]).default("mongodb_gridfs"),
  LOCAL_STORAGE_DIR: z.string().default("./private-uploads"),
  EMAIL_ADAPTER: z.enum(["dev_mock", "smtp", "resend", "brevo"]).default("dev_mock"),
  EMAIL_FROM: z
    .string()
    .default("SENU Learning Academy <no-reply@academy.senutours.lk>"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  ALLOW_TEST_SEED: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  DEV_PREVIEW_BYPASS_AUTH: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  ALLOW_PREVIEW_ADAPTERS: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  INTERNAL_CRON_SECRET: z.string().min(16).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.parse(process.env);
  const isVercelPreview =
    process.env.VERCEL_ENV === "preview" || parsed.ALLOW_PREVIEW_ADAPTERS;

  if (parsed.NODE_ENV === "production") {
    if (parsed.DEV_PREVIEW_BYPASS_AUTH) {
      throw new Error(
        "DEV_PREVIEW_BYPASS_AUTH is strictly forbidden in production."
      );
    }
    if (
      parsed.PII_ENCRYPTION_KEY === DEV_FALLBACK_PII_KEY ||
      parsed.NIC_INDEX_KEY === DEV_FALLBACK_NIC_KEY
    ) {
      throw new Error(
        "Refusing to start in production with default development encryption keys."
      );
    }
    if (parsed.STORAGE_ADAPTER === "dev_local" && !isVercelPreview) {
      throw new Error(
        "Local private storage adapter is blocked in production until an approved private object storage provider is configured."
      );
    }
    if (parsed.EMAIL_ADAPTER === "dev_mock" && !isVercelPreview) {
      throw new Error(
        "Mock email adapter is blocked in production until an approved email provider is configured."
      );
    }
  }

  cachedEnv = parsed;
  return parsed;
}

export function resetEnvCacheForTests() {
  cachedEnv = null;
}
