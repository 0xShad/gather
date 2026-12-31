import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_URL: z.preprocess(
      emptyToUndefined,
      z.string().url().default("http://localhost:3000")
    ),

    // Database (required starting Phase 1)
    DATABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    DIRECT_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

    // Better Auth (required starting Phase 1)
    BETTER_AUTH_SECRET: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
    BETTER_AUTH_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

    // QR Ticket Encryption (required starting Phase 3)
    TICKET_ENCRYPTION_KEY_VERSION: z.preprocess(emptyToUndefined, z.string().min(1).default("v1")),
    TICKET_ENCRYPTION_KEY: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^[0-9a-fA-F]{64}$/, "Must be a 64-character hex string (32 bytes)")
        .optional()
    ),

    // Optional external adapters (fall back to dev logger / local filesystem when omitted)
    RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    EMAIL_FROM: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_ACCOUNT_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_BUCKET_NAME: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_PUBLIC_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    UPSTASH_REDIS_REST_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    UPSTASH_REDIS_REST_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== "production") {
      return;
    }

    const requiredInProduction = [
      "DATABASE_URL",
      "DIRECT_URL",
      "BETTER_AUTH_SECRET",
      "BETTER_AUTH_URL",
      "TICKET_ENCRYPTION_KEY",
    ] as const;

    for (const key of requiredInProduction) {
      if (!data[key]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} is required when NODE_ENV is "production".`,
        });
      }
    }

    if (data.BETTER_AUTH_URL) {
      try {
        const hostname = new URL(data.BETTER_AUTH_URL).hostname.toLowerCase();
        if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["BETTER_AUTH_URL"],
            message: "BETTER_AUTH_URL cannot point to localhost in production.",
          });
        }
      } catch {
        // URL format is already validated by the field schema.
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  return envSchema.parse(source);
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
