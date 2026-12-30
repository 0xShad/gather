import { requireAuth } from "@/server/modules/auth/session";
import { handleCheckInRouteError, parseJsonBody } from "@/server/modules/check-in/http";
import { verifyTicket } from "@/server/modules/check-in/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const body = await parseJsonBody(request);
    const result = await verifyTicket(user.id, eventId, body);
    return okResponse(result, { request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}
