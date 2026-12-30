import { requireAuth } from "@/server/modules/auth/session";
import { handleEventRouteError } from "@/server/modules/events/http";
import { publishEvent } from "@/server/modules/events/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const event = await publishEvent(user.id, eventId);
    return okResponse({ event }, { request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
