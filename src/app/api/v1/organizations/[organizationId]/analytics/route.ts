import { z } from "zod";
import { requireAuth } from "@/server/modules/auth/session";
import { handleAttendanceRouteError } from "@/server/modules/attendance/http";
import { getOrganizationAnalytics } from "@/server/modules/attendance/org-analytics";
import { errorResponse, okResponse } from "@/server/shared/http";

const organizationIdSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await requireAuth(request);
    const { organizationId } = await context.params;
    const parsedId = organizationIdSchema.safeParse(organizationId);
    if (!parsedId.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organization ID.", {
        status: 400,
        request,
      });
    }

    const summary = await getOrganizationAnalytics(parsedId.data, session.user.id);
    return okResponse(summary, {
      request,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleAttendanceRouteError(error, request);
  }
}
