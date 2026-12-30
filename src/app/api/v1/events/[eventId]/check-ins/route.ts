import { requireAuth } from "@/server/modules/auth/session";
import { handleCheckInRouteError, parseJsonBody } from "@/server/modules/check-in/http";
import { checkInTicket } from "@/server/modules/check-in/service";
import { getRequestId, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const rateLimit = await checkRateLimit(request, "checkIn");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const body = await parseJsonBody(request);
    const requestId = getRequestId(request);
    const result = await checkInTicket(user.id, eventId, body, requestId);
    return okResponse(result, { status: 201, request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}
