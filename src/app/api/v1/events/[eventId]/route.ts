import { getSessionFromRequest, requireAuth } from "@/server/modules/auth/session";
import { handleEventRouteError, parseJsonBody } from "@/server/modules/events/http";
import { getEventById, updateEvent } from "@/server/modules/events/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const session = await getSessionFromRequest(request);
    const { eventId } = await context.params;
    const event = await getEventById(eventId, session?.user.id);
    return okResponse({ event }, { request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const body = await parseJsonBody(request);
    const event = await updateEvent(user.id, eventId, body);
    return okResponse({ event }, { request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
