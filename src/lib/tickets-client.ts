import { ApiError, request, type Page } from "@/lib/api-client";

export type RegistrationStatus = "REGISTERED" | "WAITLISTED" | "CANCELED";
export type TicketStatus = "ACTIVE" | "USED" | "REVOKED";

export interface RegisterForEventResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
    registeredAt: string;
  };
  ticket: {
    id: string;
    status: TicketStatus;
    issuedAt: string;
  };
}

export interface GuestRegistrationInput {
  guestName: string;
  guestEmail: string;
  referralSource: string;
  notes?: string;
}

export interface GuestRegistrationResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
    registeredAt: string;
    guestName: string | null;
    guestEmail: string | null;
  };
  ticket: {
    id: string;
    status: TicketStatus;
    qrToken: string;
    issuedAt: string;
  };
}

export interface MyRegistrationItem {
  id: string;
  eventId: string;
  status: RegistrationStatus;
  registeredAt: string;
  event: {
    id: string;
    title: string;
    slug: string;
    venueName: string;
    startsAt: string;
    endsAt: string;
    status: string;
    visibility: string;
    organization: {
      id: string;
      name: string;
      slug: string;
    };
  };
  ticket: {
    id: string;
    status: TicketStatus;
    issuedAt: string;
    expiresAt: string | null;
  } | null;
}

export interface OwnerTicket {
  id: string;
  registrationId: string;
  status: TicketStatus;
  issuedAt: string;
  expiresAt: string | null;
  qrToken: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    venueName: string;
    venueAddress: string | null;
    startsAt: string;
    endsAt: string;
    status: string;
  };
}

export interface RevokeTicketResult {
  ticket: {
    id: string;
    registrationId: string;
    status: TicketStatus;
    issuedAt: string;
    expiresAt: string | null;
  };
}

export interface CancelRegistrationResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
  };
  ticket: {
    id: string;
    status: TicketStatus;
  } | null;
}

export interface CheckInTicketInput {
  token: string;
  scannerDeviceId?: string;
}

export interface CheckInTicketResult {
  outcome: "ACCEPTED";
  checkIn: {
    id: string;
    ticketId: string;
    eventId: string;
    checkedInAt: string;
    scannerDeviceId: string | null;
  };
  attendee: {
    name: string;
  };
}

export interface RecentCheckInItem {
  id: string;
  ticketId: string;
  eventId: string;
  checkedInAt: string;
  scannerDeviceId: string | null;
  checkedInBy: {
    id: string;
    name: string;
  };
  attendee: {
    id: string;
    name: string;
  };
}

export type CheckInScanOutcome =
  | "ACCEPTED"
  | "ALREADY_CHECKED_IN"
  | "REVOKED"
  | "WRONG_EVENT"
  | "CANCELED"
  | "INVALID"
  | "NOT_ELIGIBLE"
  | "NOT_AUTHORIZED"
  | "NETWORK_ERROR";

export interface ClassifiedCheckInError {
  outcome: Exclude<CheckInScanOutcome, "ACCEPTED">;
  message: string;
  checkedInAt: string | null;
}

export function registerForEvent(eventId: string) {
  return request<RegisterForEventResult>(
    `/api/v1/events/${encodeURIComponent(eventId)}/registrations`,
    {
      method: "POST",
      body: {},
    }
  );
}

export function registerGuestForEvent(eventId: string, input: GuestRegistrationInput) {
  return request<GuestRegistrationResult>(
    `/api/v1/public/events/${encodeURIComponent(eventId)}/registrations`,
    {
      method: "POST",
      body: input,
    }
  );
}

export function listMyRegistrations(
  params: { cursor?: string; limit?: number } = {},
  signal?: AbortSignal
) {
  return request<Page<MyRegistrationItem>>("/api/v1/me/registrations", {
    query: {
      cursor: params.cursor,
      limit: params.limit ?? 25,
    },
    signal,
  });
}

export async function getRegistrationTicket(
  registrationId: string,
  signal?: AbortSignal
): Promise<OwnerTicket> {
  const res = await request<{ ticket: OwnerTicket }>(
    `/api/v1/registrations/${encodeURIComponent(registrationId)}/ticket`,
    { signal }
  );
  return res.ticket;
}

export function checkInTicket(eventId: string, input: CheckInTicketInput) {
  return request<CheckInTicketResult>(`/api/v1/events/${encodeURIComponent(eventId)}/check-ins`, {
    method: "POST",
    body: input,
  });
}

export function listRecentCheckIns(
  eventId: string,
  params: { cursor?: string; limit?: number } = {},
  signal?: AbortSignal
) {
  return request<Page<RecentCheckInItem>>(
    `/api/v1/events/${encodeURIComponent(eventId)}/check-ins/recent`,
    {
      query: {
        cursor: params.cursor,
        limit: params.limit ?? 25,
      },
      signal,
    }
  );
}

export function revokeTicket(ticketId: string) {
  return request<RevokeTicketResult>(`/api/v1/tickets/${encodeURIComponent(ticketId)}/revoke`, {
    method: "POST",
    body: {},
  });
}

export function cancelRegistration(registrationId: string) {
  return request<CancelRegistrationResult>(
    `/api/v1/registrations/${encodeURIComponent(registrationId)}`,
    {
      method: "DELETE",
    }
  );
}

/**
 * Maps check-in API/network errors into unmistakable scanner banner outcomes.
 */
export function classifyCheckInError(error: unknown): ClassifiedCheckInError {
  if (!(error instanceof ApiError)) {
    return {
      outcome: "NETWORK_ERROR",
      message:
        error instanceof Error && error.message
          ? error.message
          : "Unable to complete check-in. Check your connection and retry.",
      checkedInAt: null,
    };
  }

  const details =
    error.details && typeof error.details === "object"
      ? (error.details as { outcome?: unknown; checkedInAt?: unknown })
      : null;

  const checkedInAt =
    details && typeof details.checkedInAt === "string" ? details.checkedInAt : null;

  if (error.code === "NETWORK_ERROR" || error.status === 0) {
    return {
      outcome: "NETWORK_ERROR",
      message: error.message,
      checkedInAt: null,
    };
  }

  if (error.code === "NOT_AUTHORIZED" || error.status === 401 || error.status === 403) {
    return {
      outcome: "NOT_AUTHORIZED",
      message: error.message || "You are not authorized to check in attendees for this event.",
      checkedInAt: null,
    };
  }

  if (error.code === "TICKET_ALREADY_USED" || details?.outcome === "ALREADY_CHECKED_IN") {
    return {
      outcome: "ALREADY_CHECKED_IN",
      message: error.message || "This ticket has already been checked in.",
      checkedInAt,
    };
  }

  if (error.code === "TICKET_REVOKED" || details?.outcome === "REVOKED") {
    return {
      outcome: "REVOKED",
      message: error.message || "This ticket has been revoked.",
      checkedInAt: null,
    };
  }

  if (details?.outcome === "WRONG_EVENT") {
    return {
      outcome: "WRONG_EVENT",
      message: error.message || "This ticket belongs to a different event.",
      checkedInAt: null,
    };
  }

  if (details?.outcome === "CANCELED") {
    return {
      outcome: "CANCELED",
      message: error.message || "This registration or event has been canceled.",
      checkedInAt: null,
    };
  }

  if (details?.outcome === "NOT_ELIGIBLE") {
    return {
      outcome: "NOT_ELIGIBLE",
      message: error.message || "This ticket is not eligible for check-in.",
      checkedInAt: null,
    };
  }

  return {
    outcome: "INVALID",
    message: error.message || "Invalid or unrecognized ticket.",
    checkedInAt: null,
  };
}
