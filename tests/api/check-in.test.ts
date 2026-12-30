import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as staffGet, POST as staffPost } from "@/app/api/v1/events/[eventId]/staff/route";
import { DELETE as staffDelete } from "@/app/api/v1/events/[eventId]/staff/[userId]/route";
import { POST as verifyPost } from "@/app/api/v1/events/[eventId]/check-ins/verify/route";
import { POST as checkInPost } from "@/app/api/v1/events/[eventId]/check-ins/route";
import { GET as recentCheckInsGet } from "@/app/api/v1/events/[eventId]/check-ins/recent/route";
import { GET as attendeesGet } from "@/app/api/v1/events/[eventId]/attendees/route";
import * as sessionModule from "@/server/modules/auth/session";
import * as staffService from "@/server/modules/check-in/staff";
import * as checkInService from "@/server/modules/check-in/service";
import { CheckInForbiddenError, TicketAlreadyUsedError } from "@/server/modules/check-in/errors";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/modules/check-in/staff", () => ({
  listEventStaff: vi.fn(),
  assignEventStaff: vi.fn(),
  removeEventStaff: vi.fn(),
}));

vi.mock("@/server/modules/check-in/service", () => ({
  verifyTicket: vi.fn(),
  checkInTicket: vi.fn(),
  listRecentCheckIns: vi.fn(),
  listEventAttendees: vi.fn(),
}));

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";
const CHECKIN_ID = "55555555-5555-4555-8555-555555555555";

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

describe("Check-In API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET & POST /api/v1/events/[eventId]/staff", () => {
    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const res = await staffGet(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/staff`),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("returns 200 with assigned staff list", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(staffService.listEventStaff).mockResolvedValueOnce([
        {
          id: "assign-1",
          eventId: EVENT_ID,
          userId: "staff-1",
          assignedById: "user-123",
          createdAt: new Date("2026-05-01T00:00:00.000Z"),
          user: { id: "staff-1", name: "Sam", email: "sam@gather.demo", image: null },
        },
      ]);

      const res = await staffGet(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/staff`),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.staff).toHaveLength(1);
    });

    it("returns 201 when assigning staff", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(staffService.assignEventStaff).mockResolvedValueOnce({
        id: "assign-1",
        eventId: EVENT_ID,
        userId: "staff-1",
        assignedById: "user-123",
        createdAt: new Date("2026-05-01T00:00:00.000Z"),
        user: { id: "staff-1", name: "Sam", email: "sam@gather.demo", image: null },
      });

      const res = await staffPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/staff`, {
          method: "POST",
          body: JSON.stringify({ userId: "staff-1" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.staff.userId).toBe("staff-1");
    });

    it("returns 400 BAD_REQUEST for malformed JSON", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);

      const res = await staffPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/staff`, {
          method: "POST",
          body: "{invalid",
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("BAD_REQUEST");
    });
  });

  describe("DELETE /api/v1/events/[eventId]/staff/[userId]", () => {
    it("returns 200 when removing staff assignment", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(staffService.removeEventStaff).mockResolvedValueOnce({
        removed: true,
        eventId: EVENT_ID,
        userId: "staff-1",
      });

      const res = await staffDelete(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/staff/staff-1`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ eventId: EVENT_ID, userId: "staff-1" }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.removed).toBe(true);
    });
  });

  describe("POST /api/v1/events/[eventId]/check-ins/verify", () => {
    it("returns 200 with verification outcome", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.verifyTicket).mockResolvedValueOnce({
        outcome: "VALID",
        ticket: { id: TICKET_ID, status: "ACTIVE" },
        attendee: { name: "Alice" },
        checkedInAt: null,
      });

      const res = await verifyPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/check-ins/verify`, {
          method: "POST",
          body: JSON.stringify({ token: "opaque-token" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.outcome).toBe("VALID");
    });

    it("returns 403 NOT_AUTHORIZED when unassigned staff verifies ticket", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.verifyTicket).mockRejectedValueOnce(new CheckInForbiddenError());

      const res = await verifyPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/check-ins/verify`, {
          method: "POST",
          body: JSON.stringify({ token: "opaque-token" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_AUTHORIZED");
    });
  });

  describe("POST /api/v1/events/[eventId]/check-ins", () => {
    it("returns 201 ACCEPTED on successful check-in", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.checkInTicket).mockResolvedValueOnce({
        outcome: "ACCEPTED",
        checkIn: {
          id: CHECKIN_ID,
          ticketId: TICKET_ID,
          eventId: EVENT_ID,
          checkedInAt: new Date("2026-06-01T10:15:00.000Z"),
          scannerDeviceId: "gate-1",
        },
        attendee: { name: "Alice" },
      });

      const res = await checkInPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/check-ins`, {
          method: "POST",
          body: JSON.stringify({ token: "opaque-token", scannerDeviceId: "gate-1" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.outcome).toBe("ACCEPTED");
    });

    it("returns 409 TICKET_ALREADY_USED on duplicate/raced check-in", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.checkInTicket).mockRejectedValueOnce(
        new TicketAlreadyUsedError("Ticket has already been checked in.", {
          outcome: "ALREADY_CHECKED_IN",
          checkedInAt: "2026-06-01T10:10:00.000Z",
        })
      );

      const res = await checkInPost(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/check-ins`, {
          method: "POST",
          body: JSON.stringify({ token: "opaque-token" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.error.code).toBe("TICKET_ALREADY_USED");
    });
  });

  describe("GET /api/v1/events/[eventId]/check-ins/recent", () => {
    it("forwards cursor and limit query params and returns 200", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.listRecentCheckIns).mockResolvedValueOnce({
        items: [],
        nextCursor: null,
      });

      const res = await recentCheckInsGet(
        new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/check-ins/recent?limit=10`),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      expect(checkInService.listRecentCheckIns).toHaveBeenCalledWith("user-123", EVENT_ID, {
        cursor: undefined,
        limit: "10",
      });
    });
  });

  describe("GET /api/v1/events/[eventId]/attendees", () => {
    it("forwards search, status, checkedIn filters and returns 200", async () => {
      vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
      vi.mocked(checkInService.listEventAttendees).mockResolvedValueOnce({
        items: [],
        nextCursor: null,
      });

      const res = await attendeesGet(
        new Request(
          `http://localhost:3000/api/v1/events/${EVENT_ID}/attendees?search=alice&status=REGISTERED&checkedIn=false&limit=50`
        ),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );

      expect(res.status).toBe(200);
      expect(checkInService.listEventAttendees).toHaveBeenCalledWith("user-123", EVENT_ID, {
        cursor: undefined,
        limit: "50",
        search: "alice",
        status: "REGISTERED",
        checkedIn: "false",
      });
    });
  });
});
