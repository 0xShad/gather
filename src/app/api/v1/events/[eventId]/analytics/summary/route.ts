import { z } from "zod";
import { requireAuth } from "@/server/modules/auth/session";
import { getEventAnalyticsSummary } from "@/server/modules/attendance/service";
import { handleAttendanceRouteError } from "@/server/modules/attendance/http";
import { errorResponse, okResponse } from "@/server/shared/http";

const eventIdSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const session = await requireAuth(request);
    const { eventId } = await context.params;
    const parsedId = eventIdSchema.safeParse(eventId);
    if (!parsedId.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid event ID.", {
        status: 400,
        request,
      });
    }

    const summary = await getEventAnalyticsSummary(session.user.id, parsedId.data);
    return okResponse(summary, { request });
  } catch (error) {
    return handleAttendanceRouteError(error, request);
  }
}
