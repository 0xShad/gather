import { requireAuth } from "@/server/modules/auth/session";
import { handleRegistrationRouteError } from "@/server/modules/registrations/http";
import { cancelRegistration, getRegistrationById } from "@/server/modules/registrations/service";
import { getRequestId, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ registrationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { registrationId } = await context.params;
    const registration = await getRegistrationById(user.id, registrationId);
    return okResponse({ registration }, { request });
  } catch (error) {
    return handleRegistrationRouteError(error, request);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ registrationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { registrationId } = await context.params;
    const requestId = getRequestId(request);
    const result = await cancelRegistration(user.id, registrationId, requestId);
    return okResponse(result, { request });
  } catch (error) {
    return handleRegistrationRouteError(error, request);
  }
}
