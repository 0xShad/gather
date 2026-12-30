import { revalidateTag, unstable_cache } from "next/cache";
import {
  getEventById,
  listPublicEvents,
  type EventDto,
  type PaginatedEventsResult,
} from "./service";

export const PUBLIC_EVENTS_TAG = "public-events";

export function publicEventTag(eventId: string): string {
  return `public-event:${eventId}`;
}

export type PublicEventsCacheQuery = {
  cursor?: string;
  limit?: number | string;
  search?: string;
  upcomingOnly?: boolean | string;
};

function normalizePublicEventsKey(query: PublicEventsCacheQuery): string {
  return JSON.stringify({
    cursor: query.cursor ?? "",
    limit: query.limit !== undefined ? String(query.limit) : "",
    search: query.search ?? "",
    upcomingOnly: query.upcomingOnly !== undefined ? String(query.upcomingOnly) : "",
  });
}

function isMissingCacheContextError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return (
    message.includes("incrementalcache missing") ||
    message.includes("staticgenerationasyncstorage") ||
    message.includes("workunitasyncstorage")
  );
}

/**
 * Invalidates the public events list cache and, when provided, a specific public event's cache.
 * Safely no-ops when called outside a Next.js request/cache context (e.g., unit tests).
 */
export function invalidatePublicEventCache(eventId?: string): void {
  try {
    revalidateTag(PUBLIC_EVENTS_TAG);
    if (eventId) {
      revalidateTag(publicEventTag(eventId));
    }
  } catch {
    // No-op when Next.js incremental cache / request store is unavailable (e.g., Vitest).
  }
}

/**
 * Returns paginated public published events, backed by Next.js Data Cache (`unstable_cache`)
 * with a 60s TTL and `public-events` tag. Falls back to direct DB query outside Next.js.
 */
export async function getCachedPublicEvents(
  query: PublicEventsCacheQuery
): Promise<PaginatedEventsResult> {
  const normalizedKey = normalizePublicEventsKey(query);
  const cachedFn = unstable_cache(() => listPublicEvents(query), ["public-events", normalizedKey], {
    revalidate: 60,
    tags: [PUBLIC_EVENTS_TAG],
  });

  try {
    return await cachedFn();
  } catch (error) {
    if (isMissingCacheContextError(error)) {
      return listPublicEvents(query);
    }
    throw error;
  }
}

/**
 * Returns a publicly viewable event (`PUBLIC`/`UNLISTED` and `PUBLISHED`/`COMPLETED`),
 * backed by Next.js Data Cache (`unstable_cache`) with a 60s TTL and per-event tag.
 * Falls back to direct DB query outside Next.js.
 */
export async function getCachedPublicEventById(eventId: string): Promise<EventDto> {
  const cachedFn = unstable_cache(() => getEventById(eventId, null), ["public-event", eventId], {
    revalidate: 60,
    tags: [PUBLIC_EVENTS_TAG, publicEventTag(eventId)],
  });

  try {
    return await cachedFn();
  } catch (error) {
    if (isMissingCacheContextError(error)) {
      return getEventById(eventId, null);
    }
    throw error;
  }
}
