import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return okResponse(
    {
      status: "ok",
      service: "gather",
      timestamp: new Date().toISOString(),
    },
    { request }
  );
}
