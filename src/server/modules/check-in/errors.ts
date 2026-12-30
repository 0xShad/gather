import type { ApiErrorCode } from "@/server/shared/http";

export class CheckInServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "CheckInServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class CheckInNotFoundError extends CheckInServiceError {
  constructor(message = "Resource not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "CheckInNotFoundError";
  }
}

export class CheckInForbiddenError extends CheckInServiceError {
  constructor(message = "You do not have permission to perform this action.") {
    super("NOT_AUTHORIZED", message, 403);
    this.name = "CheckInForbiddenError";
  }
}

export class CheckInConflictError extends CheckInServiceError {
  constructor(message: string, details?: unknown) {
    super("CONFLICT", message, 409, details);
    this.name = "CheckInConflictError";
  }
}

export class CheckInValidationError extends CheckInServiceError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "CheckInValidationError";
  }
}

export class TicketInvalidError extends CheckInServiceError {
  constructor(message: string, status = 409, details?: unknown) {
    super("TICKET_INVALID", message, status, details);
    this.name = "TicketInvalidError";
  }
}

export class TicketAlreadyUsedError extends CheckInServiceError {
  constructor(message = "Ticket has already been checked in.", details?: unknown) {
    super("TICKET_ALREADY_USED", message, 409, details);
    this.name = "TicketAlreadyUsedError";
  }
}

export class TicketRevokedError extends CheckInServiceError {
  constructor(message = "Ticket has been revoked.", details?: unknown) {
    super("TICKET_REVOKED", message, 409, details);
    this.name = "TicketRevokedError";
  }
}
