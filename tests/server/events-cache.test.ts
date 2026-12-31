import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as publicEventsGet } from "@/app/api/v1/public/events/route";
import {
  PUBLIC_EVENTS_TAG,
  getCachedPublicEventById,
  getCachedPublicEvents,
  invalidatePublicEventCache,
  publicEventTag,
} from "@/server/modules/events/cache";
import * as eventsService from "@/server/modules/events/service";
import * as nextCache from "next/cache";

vi.mock("next/cache", () => ({
  unstable_cache: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/server/modules/events/service", () => ({
  listPublicEvents: vi.fn(),
  getEventById: vi.fn(),
}));

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";

const sampleEvent: eventsService.EventDto = {
  id: EVENT_ID,
  organizationId: ORG_ID,
  title: "Gather Summit",
  slug: "gather-summit",
  description: "Annual gathering",
  venueName: "Main Hall",
  venueAddress: "123 Market St",
  coverImageUrl: null,
  startsAt: new Date("2027-06-01T10:00:00.000Z"),
  endsAt: new Date("2027-06-01T12:00:00.000Z"),
  registrationOpensAt: null,
  registrationClosesAt: null,
  capacity: 200,
  status: "PUBLISHED",
  visibility: "PUBLIC",
  createdAt: new Date("2027-01-01T00:00:00.000Z"),
  updatedAt: new Date("2027-01-01T00:00:00.000Z"),
  registeredCount: 42,
  organization: {
    id: ORG_ID,
    name: "Gather Org",
    slug: "gather-org",
    logoUrl: null,
  },
};

describe("Events cache module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCachedPublicEvents", () => {
    it("delegates to unstable_cache with normalized key, 60s revalidate, and public-events tag", async () => {
      const expectedResult: eventsService.PaginatedEventsResult = {
        items: [sampleEvent],
        nextCursor: null,
      };
      vi.mocked(eventsService.listPublicEvents).mockResolvedValueOnce(expectedResult);
      vi.mocked(nextCache.unstable_cache).mockImplementation((fn) => fn);

      const query = { limit: 20, upcomingOnly: true, search: "summit" };
      const result = await getCachedPublicEvents(query);

      expect(result).toEqual(expectedResult);
      expect(eventsService.listPublicEvents).toHaveBeenCalledWith(query);
      expect(nextCache.unstable_cache).toHaveBeenCalledTimes(1);

      const [, keyParts, options] = vi.mocked(nextCache.unstable_cache).mock.calls[0]!;
      expect(keyParts?.[0]).toBe("public-events");
      expect(keyParts?.[1]).toBe(
        JSON.stringify({
          cursor: "",
          limit: "20",
          search: "summit",
          upcomingOnly: "true",
        })
      );
      expect(options).toEqual({
        revalidate: 60,
        tags: [PUBLIC_EVENTS_TAG],
      });
    });

    it("falls back to listPublicEvents when Next.js incrementalCache is missing", async () => {
      const expectedResult: eventsService.PaginatedEventsResult = {
        items: [sampleEvent],
        nextCursor: null,
      };
      vi.mocked(eventsService.listPublicEvents).mockResolvedValueOnce(expectedResult);
      vi.mocked(nextCache.unstable_cache).mockImplementation(() => async () => {
        throw new Error("incrementalCache missing in unstable_cache");
      });

      const query = { cursor: undefined, limit: "10" };
      const result = await getCachedPublicEvents(query);

      expect(result).toEqual(expectedResult);
      expect(eventsService.listPublicEvents).toHaveBeenCalledTimes(1);
      expect(eventsService.listPublicEvents).toHaveBeenCalledWith(query);
    });

    it("rethrows non-cache errors instead of swallowing them", async () => {
      vi.mocked(nextCache.unstable_cache).mockImplementation(() => async () => {
        throw new Error("DB connection failed");
      });

      await expect(getCachedPublicEvents({})).rejects.toThrow("DB connection failed");
      expect(eventsService.listPublicEvents).not.toHaveBeenCalled();
    });
  });

  describe("getCachedPublicEventById", () => {
    it("delegates to unstable_cache with per-event tag and null viewerUserId", async () => {
      vi.mocked(eventsService.getEventById).mockResolvedValueOnce(sampleEvent);
      vi.mocked(nextCache.unstable_cache).mockImplementation((fn) => fn);

      const result = await getCachedPublicEventById(EVENT_ID);

      expect(result).toEqual(sampleEvent);
      expect(eventsService.getEventById).toHaveBeenCalledWith(EVENT_ID, null);
      expect(nextCache.unstable_cache).toHaveBeenCalledWith(
        expect.any(Function),
        ["public-event", EVENT_ID],
        {
          revalidate: 60,
          tags: [PUBLIC_EVENTS_TAG, publicEventTag(EVENT_ID)],
        }
      );
    });

    it("falls back to getEventById(eventId, null) when incrementalCache is missing", async () => {
      vi.mocked(eventsService.getEventById).mockResolvedValueOnce(sampleEvent);
      vi.mocked(nextCache.unstable_cache).mockImplementation(() => async () => {
        throw new Error("incrementalCache missing in unstable_cache");
      });

      const result = await getCachedPublicEventById(EVENT_ID);

      expect(result).toEqual(sampleEvent);
      expect(eventsService.getEventById).toHaveBeenCalledTimes(1);
      expect(eventsService.getEventById).toHaveBeenCalledWith(EVENT_ID, null);
    });
  });

  describe("invalidatePublicEventCache", () => {
    it("invokes revalidateTag for public-events and public-event:<id>", () => {
      invalidatePublicEventCache(EVENT_ID);

      expect(nextCache.revalidateTag).toHaveBeenCalledTimes(2);
      expect(nextCache.revalidateTag).toHaveBeenNthCalledWith(1, PUBLIC_EVENTS_TAG);
      expect(nextCache.revalidateTag).toHaveBeenNthCalledWith(2, `public-event:${EVENT_ID}`);
    });

    it("invokes revalidateTag only for public-events when eventId is omitted", () => {
      invalidatePublicEventCache();

      expect(nextCache.revalidateTag).toHaveBeenCalledTimes(1);
      expect(nextCache.revalidateTag).toHaveBeenCalledWith(PUBLIC_EVENTS_TAG);
    });

    it("safely handles missing Next.js request context without throwing", () => {
      vi.mocked(nextCache.revalidateTag).mockImplementation(() => {
        throw new Error("Invariant: static generation store missing");
      });

      expect(() => invalidatePublicEventCache(EVENT_ID)).not.toThrow();
    });
  });

  describe("GET /api/v1/public/events cache headers", () => {
    it("returns Cache-Control: public, s-maxage=30, stale-while-revalidate=60", async () => {
      vi.mocked(eventsService.listPublicEvents).mockResolvedValueOnce({
        items: [sampleEvent],
        nextCursor: null,
      });
      vi.mocked(nextCache.unstable_cache).mockImplementation((fn) => fn);

      const res = await publicEventsGet(
        new Request("http://localhost:3000/api/v1/public/events?upcomingOnly=true&limit=20")
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe(
        "public, s-maxage=30, stale-while-revalidate=60"
      );
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.items).toHaveLength(1);
    });
  });
});
