import { requireAuth } from "@/server/modules/auth/session";
import { handleCheckInRouteError, parseJsonBody } from "@/server/modules/check-in/http";
import { assignEventStaff, listEventStaff } from "@/server/modules/check-in/staff";
import { getRequestId, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const staff = await listEventStaff(user.id, eventId);
    return okResponse({ staff }, { request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { user } = await requireAuth(request);
    const { eventId } = await context.params;
    const body = await parseJsonBody(request);
    const requestId = getRequestId(request);
    const assignment = await assignEventStaff(user.id, eventId, body, requestId);
    return okResponse({ staff: assignment }, { status: 201, request });
  } catch (error) {
    return handleCheckInRouteError(error, request);
  }
}
