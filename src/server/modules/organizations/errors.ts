import { UnauthorizedError } from "@/server/modules/auth/session";
import { type ApiErrorCode, errorResponse } from "@/server/shared/http";

export class DomainError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.status = status;
  }
}

export class BadRequestError extends DomainError {
  constructor(message = "Invalid request.") {
    super("BAD_REQUEST", message, 400);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "You do not have permission to perform this action.") {
    super("NOT_AUTHORIZED", message, 403);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found.") {
    super("NOT_FOUND", message, 404);
  }
}

export class ConflictError extends DomainError {
  constructor(message = "Resource conflict.") {
    super("CONFLICT", message, 409);
  }
}

export class InvitationInvalidError extends DomainError {
  constructor(message = "This invitation is invalid or has already been used.") {
    super("INVITATION_INVALID", message, 400);
  }
}

export class InvitationExpiredError extends DomainError {
  constructor(message = "This invitation has expired.") {
    super("INVITATION_EXPIRED", message, 410);
  }
}

export function mapRouteError(error: unknown, request?: Request) {
  if (error instanceof UnauthorizedError) {
    return errorResponse("UNAUTHORIZED", error.message, { status: 401, request });
  }
  if (error instanceof DomainError) {
    return errorResponse(error.code, error.message, { status: error.status, request });
  }
  return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", {
    status: 500,
    request,
  });
}
