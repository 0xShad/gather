import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { getEmailProvider } from "@/server/adapters/email";
import { prisma } from "@/server/db/prisma";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import { encryptTicketToken, hashTicketToken } from "@/server/modules/tickets/crypto";
import {
  TicketAlreadyUsedError,
  TicketForbiddenError,
  TicketNotFoundError,
  TicketRevokedError,
} from "@/server/modules/tickets/errors";
import { getTicketForOwner, revokeTicket } from "@/server/modules/tickets/service";
import {
  AlreadyRegisteredError,
  EventFullError,
  RegistrationConflictError,
  RegistrationNotFoundError,
} from "../errors";
import { getRegistrationById, listMyRegistrations, registerForEvent } from "../service";

const TEST_KEY_HEX = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const REG_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";
const USER_ID = "user-attendee-1";
const OTHER_USER_ID = "user-other-2";

vi.mock("@/server/env", () => ({
  getEnv: () => ({
    TICKET_ENCRYPTION_KEY: TEST_KEY_HEX,
    TICKET_ENCRYPTION_KEY_VERSION: "v1",
  }),
}));

vi.mock("@/server/adapters/email", () => ({
  getEmailProvider: vi.fn().mockReturnValue({
    send: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/server/modules/audit/service", () => ({
  safeRecordAuditLog: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/server/db/prisma", () => {
  const mockTx = {
    $queryRaw: vi.fn(),
    organizationMember: {
      findUnique: vi.fn(),
    },
    registration: {
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    ticket: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  };

  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
      },
      organizationMember: {
        findUnique: vi.fn(),
      },
      registration: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      ticket: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
      __mockTx: mockTx,
    },
  };
});

type MockTx = {
  $queryRaw: ReturnType<typeof vi.fn>;
  organizationMember: { findUnique: ReturnType<typeof vi.fn> };
  registration: {
    findUnique: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  ticket: {
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    findUniqueOrThrow: ReturnType<typeof vi.fn>;
  };
};

function getMockTx(): MockTx {
  return (prisma as unknown as { __mockTx: MockTx }).__mockTx;
}

function makeLockedEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: EVENT_ID,
    status: "PUBLISHED",
    visibility: "PUBLIC",
    capacity: 10,
    registrationOpensAt: null,
    registrationClosesAt: null,
    endsAt: new Date(Date.now() + 86_400_000),
    organizationId: ORG_ID,
    ...overrides,
  };
}

describe("registrations and tickets services", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("registerForEvent", () => {
    it("registers attendee, stores hashed + encrypted token (never plaintext), and records audit log", async () => {
      const tx = getMockTx();
      const registeredAt = new Date("2027-05-01T10:00:00.000Z");
      const issuedAt = new Date("2027-05-01T10:00:00.000Z");

      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent()]);
      tx.registration.findUnique.mockResolvedValueOnce(null);
      tx.registration.count.mockResolvedValueOnce(3);
      tx.registration.create.mockResolvedValueOnce({
        id: REG_ID,
        eventId: EVENT_ID,
        status: "REGISTERED",
        registeredAt,
      });
      tx.ticket.create.mockImplementationOnce(async ({ data }) => {
        expect(data.tokenHash).toMatch(/^[0-9a-f]{64}$/);
        expect(data.encryptedToken).toMatch(/^v1:/);
        expect(data.encryptedToken).not.toEqual(data.tokenHash);
        expect(hashTicketToken("sample")).not.toEqual(data.tokenHash);
        return {
          id: TICKET_ID,
          status: "ACTIVE",
          issuedAt,
        };
      });

      const result = await registerForEvent(USER_ID, EVENT_ID, "req-123");

      expect(result).toEqual({
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          status: "REGISTERED",
          registeredAt,
        },
        ticket: {
          id: TICKET_ID,
          status: "ACTIVE",
          issuedAt,
        },
      });
      expect("qrToken" in result.ticket).toBe(false);
      expect(safeRecordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          eventId: EVENT_ID,
          actorUserId: USER_ID,
          action: "registration.created",
          targetType: "Registration",
          targetId: REG_ID,
          requestId: "req-123",
        }),
        tx
      );
    });

    it("throws EventFullError (409 EVENT_FULL) when capacity is reached", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent({ capacity: 5 })]);
      tx.registration.findUnique.mockResolvedValueOnce(null);
      tx.registration.count.mockResolvedValueOnce(5);

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(EventFullError);
      expect(tx.registration.create).not.toHaveBeenCalled();
    });

    it("throws AlreadyRegisteredError (409 ALREADY_REGISTERED) when user is already registered", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent()]);
      tx.registration.findUnique.mockResolvedValueOnce({
        id: REG_ID,
        status: "REGISTERED",
      });

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        AlreadyRegisteredError
      );
    });

    it("maps Prisma P2002 unique constraint error to AlreadyRegisteredError", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent()]);
      tx.registration.findUnique.mockResolvedValueOnce(null);
      tx.registration.count.mockResolvedValueOnce(0);
      tx.registration.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint", {
          code: "P2002",
          clientVersion: "6.6.0",
        })
      );

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        AlreadyRegisteredError
      );
    });

    it("throws RegistrationConflictError when registration window is closed", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([
        makeLockedEvent({
          registrationClosesAt: new Date(Date.now() - 60_000),
        }),
      ]);

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        RegistrationConflictError
      );
    });

    it("throws RegistrationConflictError when registration window has not opened yet", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([
        makeLockedEvent({
          registrationOpensAt: new Date(Date.now() + 60_000),
        }),
      ]);

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        RegistrationConflictError
      );
    });

    it("throws RegistrationConflictError when event is CANCELED", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent({ status: "CANCELED" })]);

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        RegistrationConflictError
      );
    });

    it("throws RegistrationNotFoundError for PRIVATE event when caller is not an active member", async () => {
      const tx = getMockTx();
      tx.$queryRaw.mockResolvedValueOnce([makeLockedEvent({ visibility: "PRIVATE" })]);
      tx.organizationMember.findUnique.mockResolvedValueOnce(null);

      await expect(registerForEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(
        RegistrationNotFoundError
      );
    });

    it("dispatches confirmation email without leaking qrToken and never fails registration if email throws", async () => {
      const tx = getMockTx();
      const registeredAt = new Date("2027-05-01T10:00:00.000Z");
      const issuedAt = new Date("2027-05-01T10:00:00.000Z");
      const startsAt = new Date("2027-06-15T16:00:00.000Z");
      let capturedEncryptedToken = "";

      tx.$queryRaw.mockResolvedValueOnce([
        makeLockedEvent({
          title: "Gather Launch Night",
          venueName: "Main Hall",
          venueAddress: "100 Market St",
          startsAt,
        }),
      ]);
      tx.registration.findUnique.mockResolvedValueOnce(null);
      tx.registration.count.mockResolvedValueOnce(0);
      tx.registration.create.mockResolvedValueOnce({
        id: REG_ID,
        eventId: EVENT_ID,
        status: "REGISTERED",
        registeredAt,
      });
      tx.ticket.create.mockImplementationOnce(async ({ data }) => {
        capturedEncryptedToken = data.encryptedToken;
        return {
          id: TICKET_ID,
          status: "ACTIVE",
          issuedAt,
        };
      });

      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        email: "attendee@example.com",
        name: "Ada Lovelace",
      } as never);

      const sendMock = vi.fn().mockRejectedValueOnce(new Error("Resend 503"));
      vi.mocked(getEmailProvider).mockReturnValueOnce({ send: sendMock });

      const result = await registerForEvent(USER_ID, EVENT_ID);

      expect(result.registration.id).toBe(REG_ID);
      expect(sendMock).toHaveBeenCalledTimes(1);
      const emailPayload = sendMock.mock.calls[0]?.[0];
      expect(emailPayload.to).toBe("attendee@example.com");
      expect(emailPayload.subject).toContain("Gather Launch Night");
      expect(emailPayload.text).toContain(`/me/registrations/${REG_ID}/ticket`);
      expect(emailPayload.text).toContain("Main Hall, 100 Market St");
      expect(emailPayload.html).toContain(`/me/registrations/${REG_ID}/ticket`);
      expect(emailPayload.text).not.toContain(capturedEncryptedToken);
      expect(emailPayload.html).not.toContain(capturedEncryptedToken);
    });
  });

  describe("listMyRegistrations", () => {
    it("returns cursor-paginated registrations", async () => {
      vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([
        { id: REG_ID },
        { id: "55555555-5555-4555-8555-555555555555" },
      ] as never);

      const res = await listMyRegistrations(USER_ID, { limit: 1 });
      expect(res.items).toHaveLength(1);
      expect(res.nextCursor).toBe(REG_ID);
    });
  });

  describe("getRegistrationById", () => {
    it("returns 404 NOT_FOUND for unrelated non-member user", async () => {
      vi.mocked(prisma.registration.findUnique).mockResolvedValueOnce({
        id: REG_ID,
        eventId: EVENT_ID,
        attendeeUserId: USER_ID,
        status: "REGISTERED",
        registeredAt: new Date(),
        event: { organizationId: ORG_ID },
        ticket: null,
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);

      await expect(getRegistrationById(OTHER_USER_ID, REG_ID)).rejects.toBeInstanceOf(
        RegistrationNotFoundError
      );
    });
  });

  describe("getTicketForOwner", () => {
    it("decrypts qrToken when ticket is ACTIVE for owner", async () => {
      const rawToken = "opaque-qr-secret-token";
      const encryptedToken = encryptTicketToken(rawToken);

      vi.mocked(prisma.registration.findUnique).mockResolvedValueOnce({
        id: REG_ID,
        attendeeUserId: USER_ID,
        event: {
          id: EVENT_ID,
          title: "Gather Conf",
          slug: "gather-conf",
          venueName: "Hall A",
          venueAddress: null,
          startsAt: new Date("2027-06-01T10:00:00.000Z"),
          endsAt: new Date("2027-06-01T12:00:00.000Z"),
          status: "PUBLISHED",
        },
        ticket: {
          id: TICKET_ID,
          registrationId: REG_ID,
          encryptedToken,
          status: "ACTIVE",
          issuedAt: new Date("2027-05-01T10:00:00.000Z"),
          expiresAt: null,
        },
      } as never);

      const ticket = await getTicketForOwner(USER_ID, REG_ID);
      expect(ticket.qrToken).toBe(rawToken);
      expect(ticket.status).toBe("ACTIVE");
    });

    it("returns qrToken: null when ticket is REVOKED", async () => {
      const encryptedToken = encryptTicketToken("opaque-qr-secret-token");

      vi.mocked(prisma.registration.findUnique).mockResolvedValueOnce({
        id: REG_ID,
        attendeeUserId: USER_ID,
        event: {
          id: EVENT_ID,
          title: "Gather Conf",
          slug: "gather-conf",
          venueName: "Hall A",
          venueAddress: null,
          startsAt: new Date("2027-06-01T10:00:00.000Z"),
          endsAt: new Date("2027-06-01T12:00:00.000Z"),
          status: "PUBLISHED",
        },
        ticket: {
          id: TICKET_ID,
          registrationId: REG_ID,
          encryptedToken,
          status: "REVOKED",
          issuedAt: new Date("2027-05-01T10:00:00.000Z"),
          expiresAt: null,
        },
      } as never);

      const ticket = await getTicketForOwner(USER_ID, REG_ID);
      expect(ticket.qrToken).toBeNull();
      expect(ticket.status).toBe("REVOKED");
    });

    it("throws TicketNotFoundError (404) when caller is not the registration owner", async () => {
      vi.mocked(prisma.registration.findUnique).mockResolvedValueOnce({
        id: REG_ID,
        attendeeUserId: USER_ID,
        event: { id: EVENT_ID },
        ticket: { id: TICKET_ID, status: "ACTIVE", encryptedToken: "v1:a:b:c" },
      } as never);

      await expect(getTicketForOwner(OTHER_USER_ID, REG_ID)).rejects.toBeInstanceOf(
        TicketNotFoundError
      );
    });
  });

  describe("revokeTicket", () => {
    it("throws TicketForbiddenError (403 NOT_AUTHORIZED) when caller is CHECKIN_STAFF", async () => {
      vi.mocked(prisma.ticket.findUnique).mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "ACTIVE",
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          event: { id: EVENT_ID, organizationId: ORG_ID },
        },
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      } as never);

      await expect(revokeTicket(OTHER_USER_ID, TICKET_ID)).rejects.toBeInstanceOf(
        TicketForbiddenError
      );
    });

    it("throws TicketAlreadyUsedError (409) when ticket is already USED", async () => {
      vi.mocked(prisma.ticket.findUnique).mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "USED",
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          event: { id: EVENT_ID, organizationId: ORG_ID },
        },
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);

      await expect(revokeTicket(OTHER_USER_ID, TICKET_ID)).rejects.toBeInstanceOf(
        TicketAlreadyUsedError
      );
    });

    it("throws TicketRevokedError (409) when ticket is already REVOKED", async () => {
      vi.mocked(prisma.ticket.findUnique).mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "REVOKED",
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          event: { id: EVENT_ID, organizationId: ORG_ID },
        },
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ADMIN",
        status: "ACTIVE",
      } as never);

      await expect(revokeTicket(OTHER_USER_ID, TICKET_ID)).rejects.toBeInstanceOf(
        TicketRevokedError
      );
    });

    it("revokes ACTIVE ticket for ORGANIZER and records audit log", async () => {
      const tx = getMockTx();
      const issuedAt = new Date("2027-05-01T10:00:00.000Z");

      vi.mocked(prisma.ticket.findUnique).mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "ACTIVE",
        issuedAt,
        expiresAt: null,
        registration: {
          id: REG_ID,
          eventId: EVENT_ID,
          event: { id: EVENT_ID, organizationId: ORG_ID },
        },
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);
      tx.ticket.updateMany.mockResolvedValueOnce({ count: 1 });
      tx.ticket.findUniqueOrThrow.mockResolvedValueOnce({
        id: TICKET_ID,
        registrationId: REG_ID,
        status: "REVOKED",
        issuedAt,
        expiresAt: null,
      });

      const res = await revokeTicket(OTHER_USER_ID, TICKET_ID, "req-revoke-1");
      expect(res.ticket.status).toBe("REVOKED");
      expect(safeRecordAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "ticket.revoked",
          targetId: TICKET_ID,
          actorUserId: OTHER_USER_ID,
          requestId: "req-revoke-1",
        }),
        tx
      );
    });
  });
});
