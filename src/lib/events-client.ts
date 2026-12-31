import { request, type Page } from "@/lib/api-client";

export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELED" | "COMPLETED";
export type EventVisibility = "PUBLIC" | "UNLISTED";

export interface EventOrganizationSummary {
  id: string;
  name: string;
  slug: string;
}

export interface EventItem {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string | null;
  venueName: string | null;
  venueAddress: string | null;
  coverImageUrl?: string | null;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  capacity: number;
  registeredCount?: number;
  remainingSlots?: number;
  status: EventStatus;
  visibility: EventVisibility;
  createdAt?: string;
  updatedAt?: string;
  organization?: EventOrganizationSummary;
}

export interface ListPublicEventsQuery {
  q?: string;
  upcoming?: boolean;
  cursor?: string;
  limit?: number;
}

export interface ListOrgEventsQuery {
  status?: EventStatus | "";
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface CreateEventInput {
  title: string;
  slug: string;
  description?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  startsAt: string;
  endsAt: string;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  capacity: number;
  visibility: EventVisibility;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export function listPublicEvents(query: ListPublicEventsQuery = {}, signal?: AbortSignal) {
  return request<Page<EventItem>>("/api/v1/public/events", {
    query: {
      search: query.q,
      upcomingOnly: query.upcoming === undefined ? undefined : String(query.upcoming),
      cursor: query.cursor,
      limit: query.limit,
    },
    signal,
  });
}

export function listOrgEvents(orgId: string, query: ListOrgEventsQuery = {}, signal?: AbortSignal) {
  return request<Page<EventItem>>(`/api/v1/organizations/${encodeURIComponent(orgId)}/events`, {
    query: {
      status: query.status || undefined,
      search: query.q,
      cursor: query.cursor,
      limit: query.limit,
    },
    signal,
  });
}

export async function getEvent(eventId: string, signal?: AbortSignal): Promise<EventItem> {
  const res = await request<{ event: EventItem }>(`/api/v1/events/${encodeURIComponent(eventId)}`, {
    signal,
  });
  return res.event;
}

export async function createEvent(orgId: string, input: CreateEventInput): Promise<EventItem> {
  const res = await request<{ event: EventItem }>(
    `/api/v1/organizations/${encodeURIComponent(orgId)}/events`,
    {
      method: "POST",
      body: input,
    }
  );
  return res.event;
}

export async function updateEvent(eventId: string, input: UpdateEventInput): Promise<EventItem> {
  const res = await request<{ event: EventItem }>(`/api/v1/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: input,
  });
  return res.event;
}

export async function publishEvent(eventId: string): Promise<EventItem> {
  const res = await request<{ event: EventItem }>(
    `/api/v1/events/${encodeURIComponent(eventId)}/publish`,
    {
      method: "POST",
      body: {},
    }
  );
  return res.event;
}

export async function cancelEvent(eventId: string): Promise<EventItem> {
  const res = await request<{ event: EventItem }>(
    `/api/v1/events/${encodeURIComponent(eventId)}/cancel`,
    {
      method: "POST",
      body: {},
    }
  );
  return res.event;
}
