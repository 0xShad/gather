import { checkReadiness } from "@/server/modules/health/service";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const result = await checkReadiness();

  if (!result.ready) {
    return errorResponse("SERVICE_UNAVAILABLE", result.reason ?? "Service is not ready.", {
      status: 503,
      request,
    });
  }

  return okResponse(
    {
      status: "ready",
      checks: {
        databaseConfigured: result.databaseConfigured,
        databaseConnected: result.databaseConnected,
      },
      timestamp: new Date().toISOString(),
    },
    { request }
  );
}
