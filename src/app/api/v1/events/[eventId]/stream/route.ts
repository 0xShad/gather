import { UnauthorizedError, requireAuth } from "@/server/modules/auth/session";
import { ForbiddenError, NotFoundError } from "@/server/modules/organizations/errors";
import { createEventAttendanceStream } from "@/server/modules/realtime/sse";
import { errorResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;

    const stream = await createEventAttendanceStream({
      userId: user.id,
      eventId,
      signal: request.signal,
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return errorResponse("UNAUTHORIZED", error.message, { status: 401, request });
    }
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      return errorResponse(error.code, error.message, { status: error.status, request });
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", {
      status: 500,
      request,
    });
  }
}
