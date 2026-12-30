import { getEnv } from "@/server/env";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let databaseConfigured = false;
  try {
    const env = getEnv();
    databaseConfigured = Boolean(env.DATABASE_URL);
  } catch {
    return errorResponse("SERVICE_UNAVAILABLE", "Server environment is misconfigured.", {
      status: 503,
      request,
    });
  }

  if (!databaseConfigured) {
    return errorResponse("SERVICE_UNAVAILABLE", "Database connection is not configured yet.", {
      status: 503,
      request,
    });
  }

  // Phase 1 will add a live SELECT 1 check against Prisma/Neon here.
  return okResponse(
    {
      status: "ready",
      checks: {
        databaseConfigured: true,
      },
      timestamp: new Date().toISOString(),
    },
    { request }
  );
}
