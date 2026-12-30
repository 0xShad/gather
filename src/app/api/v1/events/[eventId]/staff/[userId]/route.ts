import { requireAuth } from "@/server/modules/auth/session";
import { handleCheckInRouteError } from "@/server/modules/check-in/http";
import { removeEventStaff } from "@/server/modules/check-in/staff";
import { getRequestId, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ eventId: string; userId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { eventId, userId } = await context.params;
    const requestId = getRequestId(request);
    const result = await removeEventStaff(user.id, eventId, userId, requestId);
    return okResponse(result, { request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}
