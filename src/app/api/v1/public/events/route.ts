import { getCachedPublicEvents } from "@/server/modules/events/cache";
import { handleEventRouteError } from "@/server/modules/events/http";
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
    const result = await getCachedPublicEvents(query);
    return okResponse(result, {
      request,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
