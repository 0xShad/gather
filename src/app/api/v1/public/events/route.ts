import { handleEventRouteError } from "@/server/modules/events/http";
import { listPublicEvents } from "@/server/modules/events/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = {
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      upcomingOnly: url.searchParams.get("upcomingOnly") ?? undefined,
    };
    const result = await listPublicEvents(query);
    return okResponse(result, { request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
