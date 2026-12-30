import type { EventItem, EventStatus, EventVisibility } from "@/lib/events-client";

export interface SerializableEventSource {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string | null;
  venueName: string | null;
  venueAddress: string | null;
  startsAt: Date | string;
  endsAt: Date | string;
  registrationOpensAt: Date | string | null;
  registrationClosesAt: Date | string | null;
  capacity: number | null;
  registeredCount?: number;
  remainingSlots?: number;
  status: EventStatus;
  visibility: EventVisibility | "PRIVATE";
  createdAt?: Date | string;
  updatedAt?: Date | string;
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toNullableIsoString(value: Date | string | null): string | null {
  if (value === null) return null;
  return toIsoString(value);
}

/**
 * Serializes a server EventDto (with Date instances) into a JSON-safe EventItem
 * for passing from Server Components to Client Components.
 */
export function toSerializableEventItem(event: SerializableEventSource): EventItem {
  const capacity = event.capacity ?? 0;
  const registeredCount = event.registeredCount;
  const remainingSlots =
    event.remainingSlots ??
    (registeredCount !== undefined ? Math.max(0, capacity - registeredCount) : undefined);

  return {
    id: event.id,
    organizationId: event.organizationId,
    title: event.title,
    slug: event.slug,
    description: event.description,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    startsAt: toIsoString(event.startsAt),
    endsAt: toIsoString(event.endsAt),
    registrationOpensAt: toNullableIsoString(event.registrationOpensAt),
    registrationClosesAt: toNullableIsoString(event.registrationClosesAt),
    capacity,
    registeredCount,
    remainingSlots,
    status: event.status,
    visibility: event.visibility === "PRIVATE" ? "UNLISTED" : event.visibility,
    createdAt: event.createdAt !== undefined ? toIsoString(event.createdAt) : undefined,
    updatedAt: event.updatedAt !== undefined ? toIsoString(event.updatedAt) : undefined,
    organization: event.organization
      ? {
          id: event.organization.id,
          name: event.organization.name,
          slug: event.organization.slug,
        }
      : undefined,
  };
}
