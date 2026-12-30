import { requireAuth } from "@/server/modules/auth/session";
import { handleCheckInRouteError } from "@/server/modules/check-in/http";
import { listEventAttendees } from "@/server/modules/check-in/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const url = new URL(request.url);
    const query = {
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      checkedIn: url.searchParams.get("checkedIn") ?? undefined,
    };
    const result = await listEventAttendees(user.id, eventId, query);
    return okResponse(result, { request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}
