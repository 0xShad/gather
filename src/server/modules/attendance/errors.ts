import type { ApiErrorCode } from "@/server/shared/http";

export class AttendanceServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "AttendanceServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class AttendanceNotFoundError extends AttendanceServiceError {
  constructor(message = "Event not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "AttendanceNotFoundError";
  }
}

export class AttendanceForbiddenError extends AttendanceServiceError {
  constructor(message = "You do not have permission to perform this action.") {
    super("NOT_AUTHORIZED", message, 403);
    this.name = "AttendanceForbiddenError";
  }
}

export class AttendanceValidationError extends AttendanceServiceError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "AttendanceValidationError";
  }
}
