import { requireAuth } from "@/server/modules/auth/session";
import {
  listOrganizationAuditLogs,
  listOrganizationAuditLogsQuerySchema,
} from "@/server/modules/audit/service";
import { mapRouteError } from "@/server/modules/organizations/errors";
import { uuidSchema } from "@/server/modules/organizations/schemas";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const idCheck = uuidSchema.safeParse(organizationId);
    if (!idCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId.", {
        status: 400,
        request,
      });
    }

    const url = new URL(request.url);
    const queryCheck = listOrganizationAuditLogsQuerySchema.safeParse({
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      action: url.searchParams.get("action") ?? undefined,
    });

    if (!queryCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid query parameters.", {
        status: 400,
        request,
        details: queryCheck.error.flatten(),
      });
    }

    const result = await listOrganizationAuditLogs(user.id, idCheck.data, queryCheck.data);
    return okResponse(result, {
      request,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
