import { requireAuth } from "@/server/modules/auth/session";
import { handleTicketRouteError } from "@/server/modules/tickets/http";
import { revokeTicket } from "@/server/modules/tickets/service";
import { getRequestId, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { ticketId } = await context.params;
    const requestId = getRequestId(request);
    const result = await revokeTicket(user.id, ticketId, requestId);
    return okResponse(result, { request });
  } catch (error) {
    return handleTicketRouteError(error, request);
  }
}
