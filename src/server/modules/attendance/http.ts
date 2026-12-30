import { UnauthorizedError } from "@/server/modules/auth/session";
import { errorResponse } from "@/server/shared/http";
import { AttendanceServiceError } from "./errors";

export function handleAttendanceRouteError(error: unknown, request: Request) {
  if (error instanceof UnauthorizedError) {
    return errorResponse("UNAUTHORIZED", error.message, {
      status: 401,
      request,
    });
  }

  if (error instanceof AttendanceServiceError) {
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
