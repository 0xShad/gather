import { UnauthorizedError } from "@/server/modules/auth/session";
import { errorResponse } from "@/server/shared/http";
import { TicketServiceError } from "./errors";

export function handleTicketRouteError(error: unknown, request: Request) {
  if (error instanceof UnauthorizedError) {
    return errorResponse("UNAUTHORIZED", error.message, {
      status: 401,
      request,
    });
  }

  if (error instanceof TicketServiceError) {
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
