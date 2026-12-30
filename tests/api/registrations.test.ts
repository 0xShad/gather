import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as registerPost } from "@/app/api/v1/events/[eventId]/registrations/route";
import { GET as myRegistrationsGet } from "@/app/api/v1/me/registrations/route";
import {
  DELETE as registrationDelete,
  GET as registrationGet,
} from "@/app/api/v1/registrations/[registrationId]/route";
import { GET as ticketGet } from "@/app/api/v1/registrations/[registrationId]/ticket/route";
import { POST as revokeTicketPost } from "@/app/api/v1/tickets/[ticketId]/revoke/route";
import * as sessionModule from "@/server/modules/auth/session";
import * as registrationsService from "@/server/modules/registrations/service";
import * as ticketsService from "@/server/modules/tickets/service";
import {
  AlreadyRegisteredError,
  EventFullError,
  RegistrationConflictError,
  RegistrationNotFoundError,
} from "@/server/modules/registrations/errors";
import { TicketForbiddenError, TicketNotFoundError } from "@/server/modules/tickets/errors";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/modules/registrations/service", () => ({
  registerForEvent: vi.fn(),
  listMyRegistrations: vi.fn(),
  getRegistrationById: vi.fn(),
  cancelRegistration: vi.fn(),
}));

vi.mock("@/server/modules/tickets/service", () => ({
  getTicketForOwner: vi.fn(),
  revokeTicket: vi.fn(),
}));

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const REG_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";

const mockAuthSession = {
  user: {
    id: "user-123",
    email: "attendee@gather.demo",
    name: "Attendee",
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

describe("registrations & tickets API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/v1/events/[eventId]/registrations", () => {
    it("returns 201 on successful registration", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.registerForEvent).mockResolvedValueOnce({
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          status: "REGISTERED",
          registeredAt: new Date("2027-05-01T10:00:00.000Z"),
        },
        ticket: {
          id: TICKET_ID,
          status: "ACTIVE",
          issuedAt: new Date("2027-05-01T10:00:00.000Z"),
        },
      });

      const res = await registerPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/registrations`, { method: "POST" }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.ok).toBe(true);
      expect(body.data.registration.id).toBe(REG_ID);
      expect(body.data.ticket.id).toBe(TICKET_ID);
    });

    it("returns 409 EVENT_FULL when event is at capacity", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.registerForEvent).mockRejectedValueOnce(new EventFullError());

      const res = await registerPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/registrations`, { method: "POST" }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(409);
      expect(body.error.code).toBe("EVENT_FULL");
    });

    it("returns 409 ALREADY_REGISTERED on duplicate registration", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.registerForEvent).mockRejectedValueOnce(
        new AlreadyRegisteredError()
      );

      const res = await registerPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/registrations`, { method: "POST" }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(409);
      expect(body.error.code).toBe("ALREADY_REGISTERED");
    });

    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const res = await registerPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/registrations`, { method: "POST" }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/v1/me/registrations", () => {
    it("returns 200 with paginated registrations", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.listMyRegistrations).mockResolvedValueOnce({
        items: [],
        nextCursor: null,
      });

      const res = await myRegistrationsGet(
        new Request("http://localhost/api/v1/me/registrations?limit=10")
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.ok).toBe(true);
      expect(registrationsService.listMyRegistrations).toHaveBeenCalledWith("user-123", {
        cursor: undefined,
        limit: "10",
      });
    });
  });

  describe("GET /api/v1/registrations/[registrationId]", () => {
    it("returns 404 when registration is not found or not accessible", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.getRegistrationById).mockRejectedValueOnce(
        new RegistrationNotFoundError()
      );

      const res = await registrationGet(
        new Request(`http://localhost/api/v1/registrations/${REG_ID}`),
        { params: Promise.resolve({ registrationId: REG_ID }) }
      );
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/v1/registrations/[registrationId]", () => {
    it("returns 200 when registration is canceled", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.cancelRegistration).mockResolvedValueOnce({
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          status: "CANCELED",
        },
        ticket: {
          id: TICKET_ID,
          status: "REVOKED",
        },
      });

      const res = await registrationDelete(
        new Request(`http://localhost/api/v1/registrations/${REG_ID}`, { method: "DELETE" }),
        { params: Promise.resolve({ registrationId: REG_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.ok).toBe(true);
      expect(body.data.registration.status).toBe("CANCELED");
      expect(body.data.ticket.status).toBe("REVOKED");
    });

    it("returns 409 CONFLICT when already checked in or canceled", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(registrationsService.cancelRegistration).mockRejectedValueOnce(
        new RegistrationConflictError(
          "Cannot cancel a registration that has already been checked in."
        )
      );

      const res = await registrationDelete(
        new Request(`http://localhost/api/v1/registrations/${REG_ID}`, { method: "DELETE" }),
        { params: Promise.resolve({ registrationId: REG_ID }) }
      );
      expect(res.status).toBe(409);
    });
  });

  describe("GET /api/v1/registrations/[registrationId]/ticket", () => {
    it("returns 200 with Cache-Control: no-store and qrToken for owner", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(ticketsService.getTicketForOwner).mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "ACTIVE",
        issuedAt: new Date("2027-05-01T10:00:00.000Z"),
        expiresAt: null,
        qrToken: "decrypted-opaque-token",
        event: {
          id: EVENT_ID,
          title: "Gather Conf",
          slug: "gather-conf",
          venueName: "Main Hall",
          venueAddress: null,
          startsAt: new Date("2027-06-01T10:00:00.000Z"),
          endsAt: new Date("2027-06-01T12:00:00.000Z"),
          status: "PUBLISHED",
        },
      });

      const res = await ticketGet(
        new Request(`http://localhost/api/v1/registrations/${REG_ID}/ticket`),
        { params: Promise.resolve({ registrationId: REG_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(body.data.ticket.qrToken).toBe("decrypted-opaque-token");
    });

    it("returns 404 for non-owner", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(ticketsService.getTicketForOwner).mockRejectedValueOnce(new TicketNotFoundError());

      const res = await ticketGet(
        new Request(`http://localhost/api/v1/registrations/${REG_ID}/ticket`),
        { params: Promise.resolve({ registrationId: REG_ID }) }
      );
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
    });
  });

  describe("POST /api/v1/tickets/[ticketId]/revoke", () => {
    it("returns 200 when ticket is revoked", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(ticketsService.revokeTicket).mockResolvedValueOnce({
        ticket: {
          id: TICKET_ID,
          registrationId: REG_ID,
          status: "REVOKED",
          issuedAt: new Date("2027-05-01T10:00:00.000Z"),
          expiresAt: null,
        },
      });

      const res = await revokeTicketPost(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/revoke`, { method: "POST" }),
        { params: Promise.resolve({ ticketId: TICKET_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.data.ticket.status).toBe("REVOKED");
    });

    it("returns 403 NOT_AUTHORIZED for CHECKIN_STAFF", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(ticketsService.revokeTicket).mockRejectedValueOnce(new TicketForbiddenError());

      const res = await revokeTicketPost(
        new Request(`http://localhost/api/v1/tickets/${TICKET_ID}/revoke`, { method: "POST" }),
        { params: Promise.resolve({ ticketId: TICKET_ID }) }
      );
      const body = await res.json();

      expect(res.status).toBe(403);
      expect(body.error.code).toBe("NOT_AUTHORIZED");
    });
  });
});
