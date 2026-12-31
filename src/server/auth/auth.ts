import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { sendEmailVerificationOtp } from "@/server/adapters/email";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";

function normalizeOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function createAuthInstance() {
  const env = getEnv();
  const isProduction = env.NODE_ENV === "production";
  const vercelUrlOrigin = normalizeOrigin(process.env.VERCEL_URL);
  const vercelBranchOrigin = normalizeOrigin(process.env.VERCEL_BRANCH_URL);
  const baseURL =
    env.BETTER_AUTH_URL ??
    (process.env.VERCEL_ENV === "preview" ? vercelUrlOrigin : undefined) ??
    env.NEXT_PUBLIC_APP_URL;
  const trustedOrigins = Array.from(
    new Set(
      [env.NEXT_PUBLIC_APP_URL, env.BETTER_AUTH_URL, vercelUrlOrigin, vercelBranchOrigin].filter(
        (v): v is string => Boolean(v)
      )
    )
  );

  const emailVerificationEnabled = Boolean(env.RESEND_API_KEY?.trim());

  return betterAuth({
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: emailVerificationEnabled,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        sendVerificationOnSignUp: emailVerificationEnabled,
        overrideDefaultEmailVerification: true,
        async sendVerificationOTP({ email, otp, type }) {
          await sendEmailVerificationOtp({ to: email, otp, type });
        },
      }),
    ],
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 minutes
      },
    },
    advanced: {
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
      },
    },
  });
}

export type AuthInstance = ReturnType<typeof createAuthInstance>;

let cachedAuth: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (!cachedAuth) {
    cachedAuth = createAuthInstance();
  }
  return cachedAuth;
}
