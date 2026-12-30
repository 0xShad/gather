import type { ApiErrorCode } from "@/server/shared/http";

export class RegistrationServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "RegistrationServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class RegistrationNotFoundError extends RegistrationServiceError {
  constructor(message = "Registration not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "RegistrationNotFoundError";
  }
}

export class RegistrationConflictError extends RegistrationServiceError {
  constructor(message: string, details?: unknown) {
    super("CONFLICT", message, 409, details);
    this.name = "RegistrationConflictError";
  }
}

export class RegistrationValidationError extends RegistrationServiceError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "RegistrationValidationError";
  }
}

export class EventFullError extends RegistrationServiceError {
  constructor(message = "This event has reached full capacity.") {
    super("EVENT_FULL", message, 409);
    this.name = "EventFullError";
  }
}

export class AlreadyRegisteredError extends RegistrationServiceError {
  constructor(message = "You are already registered for this event.") {
    super("ALREADY_REGISTERED", message, 409);
    this.name = "AlreadyRegisteredError";
  }
}
