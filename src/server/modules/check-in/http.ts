import { UnauthorizedError } from "@/server/modules/auth/session";
import { errorResponse } from "@/server/shared/http";
import { CheckInServiceError } from "./errors";

export class InvalidJsonBodyError extends Error {
  constructor() {
    super("Invalid JSON request body.");
    this.name = "InvalidJsonBodyError";
  }
}

export async function parseJsonBody(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new InvalidJsonBodyError();
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new InvalidJsonBodyError();
  }

  return body as Record<string, unknown>;
}

export function handleCheckInRouteError(error: unknown, request: Request) {
  if (error instanceof UnauthorizedError) {
    return errorResponse("UNAUTHORIZED", error.message, {
      status: 401,
      request,
    });
  }

  if (error instanceof InvalidJsonBodyError) {
    return errorResponse("BAD_REQUEST", error.message, {
      status: 400,
      request,
    });
  }

  if (error instanceof CheckInServiceError) {
    return errorResponse(error.code, error.message, {
      status: error.status,
      details: error.details,
      request,
    });
  }

  return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", {
    status: 500,
    request,
  });
}
