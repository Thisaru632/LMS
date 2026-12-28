const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "rawtoken",
  "rawsessiontoken",
  "sessiontoken",
  "secret",
  "authorization",
  "cookie",
  "nic",
  "nicencrypted",
  "dob",
  "dobencrypted",
  "residentialaddress",
  "residentialaddressencrypted",
  "pii_encryption_key",
  "nic_index_key",
]);

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value === "string") {
    // Redact bearer tokens or long hex/base64 secrets if passed inline
    if (value.length > 48 && /^[A-Za-z0-9\-_=+/]+$/.test(value)) {
      return "[REDACTED_SECRET]";
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSensitive(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.info(
      JSON.stringify({
        level: "info",
        ts: new Date().toISOString(),
        message,
        ...(meta ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(
      JSON.stringify({
        level: "warn",
        ts: new Date().toISOString(),
        message,
        ...(meta ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(
      JSON.stringify({
        level: "error",
        ts: new Date().toISOString(),
        message,
        ...(meta ? { meta: redactSensitive(meta) } : {}),
      })
    );
  },
};
