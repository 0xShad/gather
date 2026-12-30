import { requireAuth } from "@/server/modules/auth/session";
import { handleEventRouteError, parseJsonBody } from "@/server/modules/events/http";
import { createDraftEvent, listOrganizationEvents } from "@/server/modules/events/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const body = await parseJsonBody(request);
    const event = await createDraftEvent(user.id, organizationId, body);
    return okResponse({ event }, { status: 201, request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const url = new URL(request.url);
    const query = {
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
    };
    const result = await listOrganizationEvents(user.id, organizationId, query);
    return okResponse(result, { request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
