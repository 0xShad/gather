import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GET as orgEventsGet,
  POST as orgEventsPost,
} from "@/app/api/v1/organizations/[organizationId]/events/route";
import { GET as eventGet, PATCH as eventPatch } from "@/app/api/v1/events/[eventId]/route";
import { POST as eventPublishPost } from "@/app/api/v1/events/[eventId]/publish/route";
import { POST as eventCancelPost } from "@/app/api/v1/events/[eventId]/cancel/route";
import { GET as publicEventsGet } from "@/app/api/v1/public/events/route";
import * as sessionModule from "@/server/modules/auth/session";
import * as eventsService from "@/server/modules/events/service";
import {
  EventConflictError,
  EventNotFoundError,
  EventValidationError,
} from "@/server/modules/events/errors";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
    getSessionFromRequest: vi.fn(),
  };
});

vi.mock("@/server/modules/events/service", () => ({
  createDraftEvent: vi.fn(),
  listOrganizationEvents: vi.fn(),
  getEventById: vi.fn(),
  updateEvent: vi.fn(),
  publishEvent: vi.fn(),
  cancelEvent: vi.fn(),
  listPublicEvents: vi.fn(),
}));

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";

const mockAuthSession = {
  user: {
    id: "user-123",
    email: "organizer@gather.demo",
    name: "Organizer",
    image: null,
    emailVerified: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  session: {
    id: "session-123",
    userId: "user-123",
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

const sampleEventDto: eventsService.EventDto = {
  id: EVENT_ID,
  organizationId: ORG_ID,
  title: "Gather Launch",
  slug: "gather-launch",
  description: "Launch meetup",
  venueName: "Main Hall",
  venueAddress: "123 Market St",
  coverImageUrl: null,
  startsAt: new Date("2027-06-01T10:00:00.000Z"),
  endsAt: new Date("2027-06-01T12:00:00.000Z"),
  registrationOpensAt: null,
  registrationClosesAt: null,
  capacity: 100,
  status: "DRAFT",
  visibility: "PUBLIC",
  createdAt: new Date("2027-01-01T00:00:00.000Z"),
  updatedAt: new Date("2027-01-01T00:00:00.000Z"),
  registeredCount: 0,
  organization: {
    id: ORG_ID,
    name: "Gather Org",
    slug: "gather-org",
    logoUrl: null,
  },
};

describe("Events API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/v1/organizations/[organizationId]/events", () => {
    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const res = await orgEventsPost(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/events`, {
          method: "POST",
          body: JSON.stringify({ title: "Test" }),
        }),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("returns 400 BAD_REQUEST for malformed JSON", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);

      const res = await orgEventsPost(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/events`, {
          method: "POST",
          body: "{bad json",
        }),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("BAD_REQUEST");
    });

    it("returns 201 with created event", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.createDraftEvent).mockResolvedValueOnce(sampleEventDto);

      const res = await orgEventsPost(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/events`, {
          method: "POST",
          body: JSON.stringify({
            title: "Gather Launch",
            startsAt: "2027-06-01T10:00:00.000Z",
            endsAt: "2027-06-01T12:00:00.000Z",
          }),
        }),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.event.id).toBe(EVENT_ID);
    });
  });

  describe("GET /api/v1/organizations/[organizationId]/events", () => {
    it("returns 200 with paginated org events", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.listOrganizationEvents).mockResolvedValueOnce({
        items: [sampleEventDto],
        nextCursor: null,
      });

      const res = await orgEventsGet(
        new Request(
          `http://localhost:3000/api/v1/organizations/${ORG_ID}/events?limit=10&status=DRAFT`
        ),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.items).toHaveLength(1);
      expect(eventsService.listOrganizationEvents).toHaveBeenCalledWith(
        "user-123",
        ORG_ID,
        expect.objectContaining({ limit: "10", status: "DRAFT" })
      );
    });
  });

  describe("GET & PATCH /api/v1/events/[eventId]", () => {
    it("GET allows unauthenticated public access", async () => {
      vi.mocked(sessionModule.getSessionFromRequest).mockResolvedValueOnce(null);
      vi.mocked(eventsService.getEventById).mockResolvedValueOnce({
        ...sampleEventDto,
        status: "PUBLISHED",
      });

      const res = await eventGet(new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}`), {
        params: Promise.resolve({ eventId: EVENT_ID }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.event.status).toBe("PUBLISHED");
    });

    it("GET returns 404 NOT_FOUND when hidden or missing", async () => {
      vi.mocked(sessionModule.getSessionFromRequest).mockResolvedValueOnce(null);
      vi.mocked(eventsService.getEventById).mockRejectedValueOnce(new EventNotFoundError());

      const res = await eventGet(new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}`), {
        params: Promise.resolve({ eventId: EVENT_ID }),
      });

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_FOUND");
    });

    it("PATCH returns 409 CONFLICT on invalid capacity/state", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.updateEvent).mockRejectedValueOnce(
        new EventConflictError("Capacity too low")
      );

      const res = await eventPatch(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}`, {
          method: "PATCH",
          body: JSON.stringify({ capacity: 1 }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.error.code).toBe("CONFLICT");
    });
  });

  describe("POST /api/v1/events/[eventId]/publish & cancel", () => {
    it("publish returns 400 VALIDATION_ERROR when incomplete", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.publishEvent).mockRejectedValueOnce(
        new EventValidationError("Missing fields")
      );

      const res = await eventPublishPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/publish`, {
          method: "POST",
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("publish returns 200 when valid", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.publishEvent).mockResolvedValueOnce({
        ...sampleEventDto,
        status: "PUBLISHED",
      });

      const res = await eventPublishPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/publish`, {
          method: "POST",
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.event.status).toBe("PUBLISHED");
    });

    it("cancel returns 200 when canceled", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(eventsService.cancelEvent).mockResolvedValueOnce({
        ...sampleEventDto,
        status: "CANCELED",
      });

      const res = await eventCancelPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/cancel`, {
          method: "POST",
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.event.status).toBe("CANCELED");
    });
  });

  describe("GET /api/v1/public/events", () => {
    it("returns 200 with public events", async () => {
      vi.mocked(eventsService.listPublicEvents).mockResolvedValueOnce({
        items: [{ ...sampleEventDto, status: "PUBLISHED" }],
        nextCursor: null,
      });

      const res = await publicEventsGet(
        new Request("http://localhost:3000/api/v1/public/events?upcomingOnly=true&limit=20")
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.items).toHaveLength(1);
    });

    it("returns safe 500 INTERNAL_ERROR on unexpected failure", async () => {
      vi.mocked(eventsService.listPublicEvents).mockRejectedValueOnce(new Error("DB down"));

      const res = await publicEventsGet(new Request("http://localhost:3000/api/v1/public/events"));
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error.code).toBe("INTERNAL_ERROR");
      expect(body.error.message).toBe("An unexpected error occurred.");
    });
  });
});
