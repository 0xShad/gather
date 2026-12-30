import type { ApiErrorCode } from "@/server/shared/http";

export class TicketServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "TicketServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class TicketNotFoundError extends TicketServiceError {
  constructor(message = "Ticket not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "TicketNotFoundError";
  }
}

export class TicketForbiddenError extends TicketServiceError {
  constructor(message = "You do not have permission to perform this action.") {
    super("NOT_AUTHORIZED", message, 403);
    this.name = "TicketForbiddenError";
  }
}

export class TicketAlreadyUsedError extends TicketServiceError {
  constructor(message = "This ticket has already been used and cannot be revoked.") {
    super("TICKET_ALREADY_USED", message, 409);
    this.name = "TicketAlreadyUsedError";
  }
}

export class TicketRevokedError extends TicketServiceError {
  constructor(message = "This ticket has already been revoked.") {
    super("TICKET_REVOKED", message, 409);
    this.name = "TicketRevokedError";
  }
}
