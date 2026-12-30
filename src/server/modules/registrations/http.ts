import { UnauthorizedError } from "@/server/modules/auth/session";
import { errorResponse, internalErrorResponse } from "@/server/shared/http";
import { RegistrationServiceError } from "./errors";

export function handleRegistrationRouteError(error: unknown, request: Request) {
  if (error instanceof UnauthorizedError) {
    return errorResponse("UNAUTHORIZED", error.message, {
      status: 401,
      request,
    });
  }

  if (error instanceof RegistrationServiceError) {
    return errorResponse(error.code, error.message, {
      status: error.status,
      details: error.details,
      request,
    });
  }

  return internalErrorResponse(error, request);
}
