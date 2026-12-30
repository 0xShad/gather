import type { ApiErrorCode } from "@/server/shared/http";

export class EventServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "EventServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class EventNotFoundError extends EventServiceError {
  constructor(message = "Event not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "EventNotFoundError";
  }
}

export class EventForbiddenError extends EventServiceError {
  constructor(message = "You do not have permission to perform this action.") {
    super("NOT_AUTHORIZED", message, 403);
    this.name = "EventForbiddenError";
  }
}

export class EventConflictError extends EventServiceError {
  constructor(message: string, details?: unknown) {
    super("CONFLICT", message, 409, details);
    this.name = "EventConflictError";
  }
}

export class EventValidationError extends EventServiceError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "EventValidationError";
  }
}
