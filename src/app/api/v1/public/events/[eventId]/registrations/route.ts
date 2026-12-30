import { RegistrationValidationError } from "@/server/modules/registrations/errors";
import { handleRegistrationRouteError } from "@/server/modules/registrations/http";
import { registerGuestForEvent } from "@/server/modules/registrations/service";
import { getRequestId, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const rateLimit = await checkRateLimit(request, "registration");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { eventId } = await context.params;
    const requestId = getRequestId(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new RegistrationValidationError("Invalid JSON request body.");
    }

    const result = await registerGuestForEvent(eventId, body, requestId);
    return okResponse(result, {
      status: 201,
      request,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleRegistrationRouteError(error, request);
  }
}
