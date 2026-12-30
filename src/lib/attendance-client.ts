import { ApiError, request, type ApiErrorBody, type Page } from "@/lib/api-client";

export type RegistrationStatus = "REGISTERED" | "CANCELED" | "WAITLISTED";

export interface DailyActivityPoint {
  date: string;
  label: string;
  registrations: number;
  checkIns: number;
}

export interface TopEventMetric {
  id: string;
  title: string;
  startsAt: string;
  status: string;
  registrations: number;
  checkIns: number;
  capacity: number | null;
}

export interface OrgAnalyticsSummary {
  organizationId: string;
  totals: {
    totalEvents: number;
    publishedEvents: number;
    totalRegistrations: number;
    totalCheckIns: number;
    checkInRate: number;
  };
  dailySeries: DailyActivityPoint[];
  topEvents: TopEventMetric[];
}

export interface EventAnalyticsSummary {
  eventId: string;
  totalRegistrations: number;
  canceledRegistrations: number;
  checkedInCount: number;
  capacity: number | null;
  remainingCapacity: number | null;
  attendanceRate: number;
  recentCheckIns: Array<{
    id: string;
    attendeeName: string;
    checkedInAt: string;
  }>;
  dailySeries?: DailyActivityPoint[];
}

export interface EventAttendeeItem {
  registrationId: string;
  status: RegistrationStatus;
  registeredAt: string;
  attendee: {
    id: string;
    name: string;
    email: string;
  };
  ticket: {
    id: string;
    status: string;
  } | null;
  checkIn: {
    id: string;
    checkedInAt: string;
    scannerDeviceId: string | null;
  } | null;
}

export interface ListEventAttendeesQuery {
  cursor?: string;
  limit?: number;
  search?: string;
  status?: RegistrationStatus | "";
  checkedIn?: boolean;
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

export interface ListRecentCheckInsQuery {
  cursor?: string;
  limit?: number;
}

export interface ExportEventAttendeesOptions {
  status?: RegistrationStatus | "";
  checkedIn?: boolean;
}

export interface EventStaffMember {
  id: string;
  eventId: string;
  userId: string;
  assignedById: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
}

export function getOrganizationAnalytics(orgId: string, signal?: AbortSignal) {
  return request<OrgAnalyticsSummary>(
    `/api/v1/organizations/${encodeURIComponent(orgId)}/analytics`,
    { signal }
  );
}

export function getEventAnalyticsSummary(eventId: string, signal?: AbortSignal) {
  return request<EventAnalyticsSummary>(
    `/api/v1/events/${encodeURIComponent(eventId)}/analytics/summary`,
    { signal }
  );
}

export function listEventAttendees(
  eventId: string,
  query: ListEventAttendeesQuery = {},
  signal?: AbortSignal
) {
  return request<Page<EventAttendeeItem>>(
    `/api/v1/events/${encodeURIComponent(eventId)}/attendees`,
    {
      query: {
        cursor: query.cursor,
        limit: query.limit,
        search: query.search?.trim() || undefined,
        status: query.status || undefined,
        checkedIn: query.checkedIn === undefined ? undefined : String(query.checkedIn),
      },
      signal,
    }
  );
}

export function listRecentCheckIns(
  eventId: string,
  query: ListRecentCheckInsQuery = {},
  signal?: AbortSignal
) {
  return request<Page<RecentCheckInItem>>(
    `/api/v1/events/${encodeURIComponent(eventId)}/check-ins/recent`,
    {
      query: {
        cursor: query.cursor,
        limit: query.limit,
      },
      signal,
    }
  );
}

function parseDownloadFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const match = /filename\*?=(?:UTF-8''|"?)([^";\n]+)"?/i.exec(contentDisposition);
  if (!match?.[1]) return fallback;
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim();
  }
}

export async function exportEventAttendeesCsv(
  eventId: string,
  options: ExportEventAttendeesOptions = {}
): Promise<{ filename: string }> {
  let res: Response;
  try {
    res = await fetch(`/api/v1/events/${encodeURIComponent(eventId)}/exports/attendees`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: options.status || undefined,
        checkedIn: options.checkedIn,
      }),
    });
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Unable to reach the server. Check your connection and try again.",
      status: 0,
    });
  }

  if (!res.ok) {
    type ExportErrorEnvelope = {
      requestId?: string;
      error?: ApiErrorBody;
      message?: string;
      code?: string;
    };
    let parsed: ExportErrorEnvelope | null = null;
    try {
      parsed = (await res.json()) as ExportErrorEnvelope;
    } catch {
      parsed = null;
    }
    if (parsed?.error) {
      throw new ApiError({
        code: parsed.error.code,
        message: parsed.error.message,
        details: parsed.error.details,
        status: res.status,
        requestId: parsed.requestId,
      });
    }
    throw new ApiError({
      code: parsed?.code ?? "EXPORT_FAILED",
      message: parsed?.message ?? `CSV export failed with status ${res.status}`,
      status: res.status,
    });
  }

  const blob = await res.blob();
  const filename = parseDownloadFilename(
    res.headers.get("Content-Disposition"),
    `attendees-${eventId}.csv`
  );

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return { filename };
}

export async function listEventStaff(
  eventId: string,
  signal?: AbortSignal
): Promise<EventStaffMember[]> {
  const res = await request<
    { staff: EventStaffMember[] } | EventStaffMember[] | Page<EventStaffMember>
  >(`/api/v1/events/${encodeURIComponent(eventId)}/staff`, { signal });
  if (Array.isArray(res)) return res;
  if ("staff" in res) return res.staff;
  return res.items;
}

export async function assignEventStaff(eventId: string, userId: string): Promise<EventStaffMember> {
  const res = await request<{ staff: EventStaffMember }>(
    `/api/v1/events/${encodeURIComponent(eventId)}/staff`,
    {
      method: "POST",
      body: { userId },
    }
  );
  return res.staff;
}

export function removeEventStaff(eventId: string, userId: string) {
  return request<unknown>(
    `/api/v1/events/${encodeURIComponent(eventId)}/staff/${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
}
