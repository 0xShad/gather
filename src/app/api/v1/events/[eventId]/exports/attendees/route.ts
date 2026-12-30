import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/modules/auth/session";
import { exportAttendeesBodySchema } from "@/server/modules/attendance/schemas";
import { exportEventAttendeesCsv } from "@/server/modules/attendance/service";
import { handleAttendanceRouteError } from "@/server/modules/attendance/http";
import { errorResponse, getRequestId } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

const eventIdSchema = z.string().uuid();

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const requestId = getRequestId(request);

  try {
    const rateLimit = await checkRateLimit(request, "export");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const session = await requireAuth(request);
    const { eventId } = await context.params;
    const parsedId = eventIdSchema.safeParse(eventId);
    if (!parsedId.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid event ID.", {
        status: 400,
        request,
      });
    }

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        return errorResponse("BAD_REQUEST", "Invalid JSON request body.", {
          status: 400,
          request,
        });
      }
    }

    const parsedBody = exportAttendeesBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid export filter parameters.", {
        status: 400,
        details: parsedBody.error.flatten(),
        request,
      });
    }

    const result = await exportEventAttendeesCsv(
      session.user.id,
      parsedId.data,
      parsedBody.data,
      requestId
    );

    return new NextResponse(result.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
        "X-Export-Truncated": result.truncated ? "true" : "false",
      },
    });
  } catch (error) {
    return handleAttendanceRouteError(error, request);
  }
}
