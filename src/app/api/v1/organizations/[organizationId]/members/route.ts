import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import { listMembersQuerySchema, uuidSchema } from "@/server/modules/organizations/schemas";
import { listMembers } from "@/server/modules/organizations/service";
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
    const queryCheck = listMembersQuerySchema.safeParse({
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    if (!queryCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid query parameters.", {
        status: 400,
        request,
        details: queryCheck.error.flatten(),
      });
    }

    const page = await listMembers(user.id, idCheck.data, queryCheck.data);
    return okResponse(page, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
