import { requireAuth } from "@/server/modules/auth/session";
import { handleTicketRouteError } from "@/server/modules/tickets/http";
import { getTicketForOwner } from "@/server/modules/tickets/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ registrationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { registrationId } = await context.params;
    const ticket = await getTicketForOwner(user.id, registrationId);
    return okResponse(
      { ticket },
      {
        request,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return handleTicketRouteError(error, request);
  }
}
