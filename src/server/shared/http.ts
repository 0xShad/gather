import { NextResponse } from "next/server";
import { randomUUID } from "crypto";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "NOT_AUTHORIZED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "EVENT_FULL"
  | "ALREADY_REGISTERED"
  | "TICKET_INVALID"
  | "TICKET_ALREADY_USED"
  | "TICKET_REVOKED"
  | "INVITATION_EXPIRED"
  | "INVITATION_INVALID"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

export function getRequestId(request?: Request): string {
  const incoming = request?.headers.get("x-request-id")?.trim();
  if (incoming && SAFE_REQUEST_ID_PATTERN.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}

export function okResponse<T>(
  data: T,
  options?: { status?: number; request?: Request; headers?: HeadersInit }
) {
  const requestId = getRequestId(options?.request);
  const headers = new Headers(options?.headers);
  headers.set("x-request-id", requestId);
  if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }

  return NextResponse.json(
    {
      ok: true,
      requestId,
      data,
    },
    { status: options?.status ?? 200, headers }
  );
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  options?: { status?: number; request?: Request; details?: unknown; headers?: HeadersInit }
) {
  const requestId = getRequestId(options?.request);
  const headers = new Headers(options?.headers);
  headers.set("x-request-id", requestId);
  if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }

  return NextResponse.json(
    {
      ok: false,
      requestId,
      error: {
        code,
        message,
        ...(options?.details !== undefined ? { details: options.details } : {}),
      },
    },
    { status: options?.status ?? 400, headers }
  );
}
