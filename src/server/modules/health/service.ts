import { getEnv } from "@/server/env";
import { prisma } from "@/server/db/prisma";

export interface ReadinessCheckResult {
  ready: boolean;
  databaseConfigured: boolean;
  databaseConnected: boolean;
  reason?: string;
}

export async function checkReadiness(): Promise<ReadinessCheckResult> {
  let databaseConfigured = false;
  try {
    const env = getEnv();
    databaseConfigured = Boolean(env.DATABASE_URL);
  } catch {
    return {
      ready: false,
      databaseConfigured: false,
      databaseConnected: false,
      reason: "Server environment is misconfigured.",
    };
  }

  if (!databaseConfigured) {
    return {
      ready: false,
      databaseConfigured: false,
      databaseConnected: false,
      reason: "Database connection is not configured yet.",
    };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Database readiness check timed out.")), 5000);
    });
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeoutPromise]);
    return {
      ready: true,
      databaseConfigured: true,
      databaseConnected: true,
    };
  } catch {
    return {
      ready: false,
      databaseConfigured: true,
      databaseConnected: false,
      reason: "Database connection check failed.",
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
