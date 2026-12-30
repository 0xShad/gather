import { requireAuth } from "@/server/modules/auth/session";
import { handleRegistrationRouteError } from "@/server/modules/registrations/http";
import { registerForEvent } from "@/server/modules/registrations/service";
import { getRequestId, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const rateLimit = await checkRateLimit(request, "registration");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const requestId = getRequestId(request);
    const result = await registerForEvent(user.id, eventId, requestId);
    return okResponse(result, { status: 201, request });
  } catch (error) {
    return handleRegistrationRouteError(error, request);
  }
}
