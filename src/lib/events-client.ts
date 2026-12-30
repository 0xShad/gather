import { request, type Page } from "@/lib/api-client";

export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";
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
      q: query.q,
      upcoming: query.upcoming === undefined ? undefined : String(query.upcoming),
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
      q: query.q,
      cursor: query.cursor,
      limit: query.limit,
    },
    signal,
  });
}

export function getEvent(eventId: string, signal?: AbortSignal) {
  return request<EventItem>(`/api/v1/events/${encodeURIComponent(eventId)}`, { signal });
}

export function createEvent(orgId: string, input: CreateEventInput) {
  return request<EventItem>(`/api/v1/organizations/${encodeURIComponent(orgId)}/events`, {
    method: "POST",
    body: input,
  });
}

export function updateEvent(eventId: string, input: UpdateEventInput) {
  return request<EventItem>(`/api/v1/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: input,
  });
}

export function publishEvent(eventId: string) {
  return request<EventItem>(`/api/v1/events/${encodeURIComponent(eventId)}/publish`, {
    method: "POST",
    body: {},
  });
}

export function cancelEvent(eventId: string) {
  return request<EventItem>(`/api/v1/events/${encodeURIComponent(eventId)}/cancel`, {
    method: "POST",
    body: {},
  });
}
