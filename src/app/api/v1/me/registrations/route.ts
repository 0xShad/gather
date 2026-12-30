import { requireAuth } from "@/server/modules/auth/session";
import { handleRegistrationRouteError } from "@/server/modules/registrations/http";
import { listMyRegistrations } from "@/server/modules/registrations/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const url = new URL(request.url);
    const result = await listMyRegistrations(user.id, {
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    return okResponse(result, { request });
  } catch (error) {
    return handleRegistrationRouteError(error, request);
  }
}
