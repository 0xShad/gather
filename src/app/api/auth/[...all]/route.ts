import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth/auth";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { GET: handler } = toNextJsHandler(getAuth());
  return handler(request);
}

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "auth");
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const { POST: handler } = toNextJsHandler(getAuth());
  return handler(request);
}
