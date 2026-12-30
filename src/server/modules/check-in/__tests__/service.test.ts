import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashTicketToken } from "@/server/modules/tickets/crypto";
import {
  CheckInConflictError,
  CheckInForbiddenError,
  CheckInNotFoundError,
  CheckInValidationError,
  TicketAlreadyUsedError,
  TicketInvalidError,
  TicketRevokedError,
} from "../errors";
import { assignEventStaff, listEventStaff, removeEventStaff } from "../staff";
import { checkInTicket, listEventAttendees, listRecentCheckIns, verifyTicket } from "../service";

const { mockPrisma, mockRecordAuditLog } = vi.hoisted(() => {
  const prismaClient = {
    event: {
      findUnique: vi.fn(),
    },
    organizationMember: {
      findUnique: vi.fn(),
    },
    eventStaff: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    ticket: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    checkIn: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    registration: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  return {
    mockPrisma: prismaClient,
    mockRecordAuditLog: vi.fn(),
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/server/modules/audit/service", () => ({
  recordAuditLog: mockRecordAuditLog,
}));

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_EVENT_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";
const CHECKIN_ID = "55555555-5555-4555-8555-555555555555";
const STAFF_ASSIGNMENT_ID = "66666666-6666-4666-8666-666666666666";
const REG_ID = "77777777-7777-4777-8777-777777777777";

const RAW_TOKEN = "opaque-high-entropy-ticket-token-12345";

function makeTicketRecord(overrides?: {
  eventId?: string;
  eventStatus?: "DRAFT" | "PUBLISHED" | "CANCELED" | "COMPLETED";
  ticketStatus?: "ACTIVE" | "REVOKED" | "USED";
  regStatus?: "REGISTERED" | "WAITLISTED" | "CANCELED";
  expiresAt?: Date | null;
  checkIn?: { id: string; checkedInAt: Date; scannerDeviceId: string | null } | null;
}) {
  return {
    id: TICKET_ID,
    status: overrides?.ticketStatus ?? "ACTIVE",
    expiresAt: overrides?.expiresAt ?? null,
    registration: {
      id: REG_ID,
      eventId: overrides?.eventId ?? EVENT_ID,
      status: overrides?.regStatus ?? "REGISTERED",
      attendee: {
        id: "attendee-1",
        name: "Alice Attendee",
      },
      event: {
        id: overrides?.eventId ?? EVENT_ID,
        status: overrides?.eventStatus ?? "PUBLISHED",
      },
    },
    checkIn: overrides?.checkIn ?? null,
  };
}

describe("Check-In Staff & Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (callback: (tx: typeof mockPrisma) => unknown) => callback(mockPrisma)
    );
  });

  describe("Per-Event Staff Authorization & Assignment", () => {
    it("returns 404 NOT_FOUND when actor is not an active member of the event org", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce(null);

      await expect(listEventStaff("outsider-1", EVENT_ID)).rejects.toBeInstanceOf(
        CheckInNotFoundError
      );
    });

    it("returns 403 NOT_AUTHORIZED when CHECKIN_STAFF tries to list or manage event staff", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      });

      await expect(listEventStaff("staff-1", EVENT_ID)).rejects.toBeInstanceOf(
        CheckInForbiddenError
      );
    });

    it("assigns an active org member as event staff and records audit log", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique
        .mockResolvedValueOnce({ role: "ORGANIZER", status: "ACTIVE" })
        .mockResolvedValueOnce({ status: "ACTIVE" });

      const createdStaff = {
        id: STAFF_ASSIGNMENT_ID,
        eventId: EVENT_ID,
        userId: "staff-1",
        assignedById: "organizer-1",
        createdAt: new Date("2026-05-01T10:00:00.000Z"),
        user: {
          id: "staff-1",
          name: "Sam Staff",
          email: "sam@gather.demo",
          image: null,
        },
      };
      mockPrisma.eventStaff.create.mockResolvedValueOnce(createdStaff);

      const result = await assignEventStaff(
        "organizer-1",
        EVENT_ID,
        { userId: "staff-1" },
        "req-1"
      );

      expect(result).toEqual(createdStaff);
      expect(mockRecordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          eventId: EVENT_ID,
          actorUserId: "organizer-1",
          action: "event_staff.assigned",
          targetType: "event_staff",
          targetId: STAFF_ASSIGNMENT_ID,
          requestId: "req-1",
        }),
        mockPrisma
      );
    });

    it("throws 400 VALIDATION_ERROR when assigning a user who is not an active org member", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique
        .mockResolvedValueOnce({ role: "ADMIN", status: "ACTIVE" })
        .mockResolvedValueOnce({ status: "SUSPENDED" });

      await expect(
        assignEventStaff("admin-1", EVENT_ID, { userId: "staff-1" })
      ).rejects.toBeInstanceOf(CheckInValidationError);
    });

    it("throws 409 CONFLICT on duplicate event staff assignment (P2002)", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique
        .mockResolvedValueOnce({ role: "OWNER", status: "ACTIVE" })
        .mockResolvedValueOnce({ status: "ACTIVE" });
      mockPrisma.eventStaff.create.mockRejectedValueOnce({ code: "P2002" });

      await expect(
        assignEventStaff("owner-1", EVENT_ID, { userId: "staff-1" })
      ).rejects.toBeInstanceOf(CheckInConflictError);
    });

    it("removes event staff assignment and records audit log", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      });
      mockPrisma.eventStaff.findUnique.mockResolvedValueOnce({ id: STAFF_ASSIGNMENT_ID });
      mockPrisma.eventStaff.delete.mockResolvedValueOnce({ id: STAFF_ASSIGNMENT_ID });

      const result = await removeEventStaff("organizer-1", EVENT_ID, "staff-1", "req-2");

      expect(result).toEqual({ removed: true, eventId: EVENT_ID, userId: "staff-1" });
      expect(mockRecordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "event_staff.removed",
          targetId: STAFF_ASSIGNMENT_ID,
          requestId: "req-2",
        }),
        mockPrisma
      );
    });

    it("denies unassigned CHECKIN_STAFF with 403 NOT_AUTHORIZED on verify/check-in", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      });
      mockPrisma.eventStaff.findUnique.mockResolvedValueOnce(null);

      await expect(
        verifyTicket("staff-unassigned", EVENT_ID, { token: RAW_TOKEN })
      ).rejects.toBeInstanceOf(CheckInForbiddenError);
    });

    it("allows OWNER/ADMIN/ORGANIZER to verify without an event_staff row", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      });
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicketRecord());

      const result = await verifyTicket("organizer-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result.outcome).toBe("VALID");
      expect(mockPrisma.eventStaff.findUnique).not.toHaveBeenCalled();
    });
  });

  describe("verifyTicket outcomes", () => {
    beforeEach(() => {
      mockPrisma.event.findUnique.mockResolvedValue({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValue({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      });
      mockPrisma.eventStaff.findUnique.mockResolvedValue({ id: STAFF_ASSIGNMENT_ID });
    });

    it("returns INVALID when token hash is not found", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(null);

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(mockPrisma.ticket.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tokenHash: hashTicketToken(RAW_TOKEN) },
        })
      );
      expect(result).toEqual({
        outcome: "INVALID",
        ticket: null,
        attendee: null,
        checkedInAt: null,
      });
    });

    it("returns WRONG_EVENT when ticket belongs to another event", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ eventId: OTHER_EVENT_ID })
      );

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result).toEqual({
        outcome: "WRONG_EVENT",
        ticket: null,
        attendee: null,
        checkedInAt: null,
      });
    });

    it("returns REVOKED when ticket status is REVOKED", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ ticketStatus: "REVOKED" })
      );

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result.outcome).toBe("REVOKED");
    });

    it("returns CANCELED when registration or event is canceled", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ regStatus: "CANCELED" })
      );

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result.outcome).toBe("CANCELED");
    });

    it("returns ALREADY_CHECKED_IN with checkedInAt when ticket already has a check-in", async () => {
      const checkedInAt = new Date("2026-06-01T10:05:00.000Z");
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({
          ticketStatus: "USED",
          checkIn: { id: CHECKIN_ID, checkedInAt, scannerDeviceId: "gate-1" },
        })
      );

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result.outcome).toBe("ALREADY_CHECKED_IN");
      expect(result.checkedInAt).toEqual(checkedInAt);
    });

    it("returns NOT_ELIGIBLE when event is DRAFT", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ eventStatus: "DRAFT" })
      );

      const result = await verifyTicket("staff-1", EVENT_ID, { token: RAW_TOKEN });

      expect(result.outcome).toBe("NOT_ELIGIBLE");
    });
  });

  describe("checkInTicket atomic flow & race handling", () => {
    beforeEach(() => {
      mockPrisma.event.findUnique.mockResolvedValue({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValue({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      });
      mockPrisma.eventStaff.findUnique.mockResolvedValue({ id: STAFF_ASSIGNMENT_ID });
    });

    it("atomically creates CheckIn, marks ticket USED, and records audit log without raw token", async () => {
      const checkedInAt = new Date("2026-06-01T10:15:00.000Z");
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicketRecord());
      mockPrisma.checkIn.create.mockResolvedValueOnce({
        id: CHECKIN_ID,
        ticketId: TICKET_ID,
        eventId: EVENT_ID,
        checkedInAt,
        scannerDeviceId: "gate-a",
      });
      mockPrisma.ticket.update.mockResolvedValueOnce({ id: TICKET_ID, status: "USED" });

      const result = await checkInTicket(
        "staff-1",
        EVENT_ID,
        { token: RAW_TOKEN, scannerDeviceId: "gate-a" },
        "req-checkin-1"
      );

      expect(result).toEqual({
        outcome: "ACCEPTED",
        checkIn: {
          id: CHECKIN_ID,
          ticketId: TICKET_ID,
          eventId: EVENT_ID,
          checkedInAt,
          scannerDeviceId: "gate-a",
        },
        attendee: { name: "Alice Attendee" },
      });

      expect(mockRecordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "ticket.checked_in",
          targetId: TICKET_ID,
          requestId: "req-checkin-1",
          metadata: {
            checkInId: CHECKIN_ID,
            scannerDeviceId: "gate-a",
          },
        }),
        mockPrisma
      );
      expect(JSON.stringify(mockRecordAuditLog.mock.calls)).not.toContain(RAW_TOKEN);
    });

    it("throws 404 TICKET_INVALID when ticket is missing", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(null);

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toMatchObject({
        code: "TICKET_INVALID",
        status: 404,
        details: { outcome: "INVALID" },
      });
    });

    it("throws 409 TICKET_INVALID with WRONG_EVENT when ticket belongs to another event", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ eventId: OTHER_EVENT_ID })
      );

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toBeInstanceOf(
        TicketInvalidError
      );
    });

    it("throws 409 TICKET_REVOKED when ticket is revoked", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ ticketStatus: "REVOKED" })
      );

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toBeInstanceOf(
        TicketRevokedError
      );
    });

    it("throws 409 TICKET_INVALID with CANCELED when registration is canceled", async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({ regStatus: "CANCELED" })
      );

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toMatchObject({
        code: "TICKET_INVALID",
        status: 409,
        details: { outcome: "CANCELED" },
      });
    });

    it("throws 409 TICKET_ALREADY_USED when ticket is already checked in", async () => {
      const checkedInAt = new Date("2026-06-01T10:00:00.000Z");
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(
        makeTicketRecord({
          ticketStatus: "USED",
          checkIn: { id: CHECKIN_ID, checkedInAt, scannerDeviceId: null },
        })
      );

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toBeInstanceOf(
        TicketAlreadyUsedError
      );
    });

    it("maps concurrent P2002 unique constraint race on check_ins.ticket_id to 409 TICKET_ALREADY_USED", async () => {
      const racedCheckedInAt = new Date("2026-06-01T10:15:00.000Z");
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(makeTicketRecord()).mockResolvedValueOnce({
        checkIn: { checkedInAt: racedCheckedInAt },
      });
      mockPrisma.checkIn.create.mockRejectedValueOnce({ code: "P2002" });

      await expect(checkInTicket("staff-1", EVENT_ID, { token: RAW_TOKEN })).rejects.toMatchObject({
        code: "TICKET_ALREADY_USED",
        status: 409,
        details: {
          outcome: "ALREADY_CHECKED_IN",
          checkedInAt: racedCheckedInAt.toISOString(),
        },
      });
    });
  });

  describe("listRecentCheckIns & listEventAttendees", () => {
    it("returns cursor-paginated recent check-ins", async () => {
      mockPrisma.event.findUnique.mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      });

      const t1 = new Date("2026-06-01T10:10:00.000Z");
      const t2 = new Date("2026-06-01T10:05:00.000Z");
      mockPrisma.checkIn.findMany.mockResolvedValueOnce([
        {
          id: CHECKIN_ID,
          ticketId: TICKET_ID,
          eventId: EVENT_ID,
          checkedInAt: t1,
          scannerDeviceId: "gate-1",
          checkedInBy: { id: "staff-1", name: "Sam Staff" },
          ticket: { registration: { attendee: { id: "att-1", name: "Alice" } } },
        },
        {
          id: "99999999-9999-4999-8999-999999999999",
          ticketId: "88888888-8888-4888-8888-888888888888",
          eventId: EVENT_ID,
          checkedInAt: t2,
          scannerDeviceId: null,
          checkedInBy: { id: "staff-1", name: "Sam Staff" },
          ticket: { registration: { attendee: { id: "att-2", name: "Bob" } } },
        },
      ]);

      const result = await listRecentCheckIns("organizer-1", EVENT_ID, { limit: 1 });

      expect(result.items).toHaveLength(1);
      expect(result.nextCursor).toBe(CHECKIN_ID);
      expect(result.items[0]?.attendee.name).toBe("Alice");
    });

    it("masks attendee emails for CHECKIN_STAFF but exposes full email to ORGANIZER", async () => {
      mockPrisma.event.findUnique.mockResolvedValue({
        id: EVENT_ID,
        organizationId: ORG_ID,
        status: "PUBLISHED",
      });
      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      });
      mockPrisma.eventStaff.findUnique.mockResolvedValueOnce({ id: STAFF_ASSIGNMENT_ID });

      mockPrisma.registration.findMany.mockResolvedValueOnce([
        {
          id: REG_ID,
          status: "REGISTERED",
          registeredAt: new Date("2026-05-01T00:00:00.000Z"),
          attendee: { id: "att-1", name: "Alice", email: "alice@example.com" },
          ticket: { id: TICKET_ID, status: "ACTIVE", checkIn: null },
        },
      ]);

      const staffView = await listEventAttendees("staff-1", EVENT_ID, {});
      expect(staffView.items[0]?.attendee.email).toBe("al***@example.com");

      mockPrisma.organizationMember.findUnique.mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      });
      mockPrisma.registration.findMany.mockResolvedValueOnce([
        {
          id: REG_ID,
          status: "REGISTERED",
          registeredAt: new Date("2026-05-01T00:00:00.000Z"),
          attendee: { id: "att-1", name: "Alice", email: "alice@example.com" },
          ticket: { id: TICKET_ID, status: "ACTIVE", checkIn: null },
        },
      ]);

      const organizerView = await listEventAttendees("organizer-1", EVENT_ID, {});
      expect(organizerView.items[0]?.attendee.email).toBe("alice@example.com");
    });
  });
});
