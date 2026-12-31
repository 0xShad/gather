import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelEvent,
  createDraftEvent,
  generateEventSlug,
  getEventById,
  listOrganizationEvents,
  listPublicEvents,
  publishEvent,
  updateEvent,
} from "../service";
import {
  EventConflictError,
  EventForbiddenError,
  EventNotFoundError,
  EventValidationError,
} from "../errors";
import { prisma } from "@/server/db/prisma";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "user-123";

vi.mock("@/server/db/prisma", () => {
  const mockTx = {
    event: {
      update: vi.fn(),
    },
    ticket: {
      updateMany: vi.fn(),
    },
  };

  return {
    prisma: {
      organizationMember: {
        findUnique: vi.fn(),
      },
      event: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      registration: {
        count: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
      __mockTx: mockTx,
    },
  };
});

function makeEventRecord(overrides: Record<string, unknown> = {}) {
  const startsAt = new Date("2027-06-01T10:00:00.000Z");
  const endsAt = new Date("2027-06-01T12:00:00.000Z");
  return {
    id: EVENT_ID,
    organizationId: ORG_ID,
    title: "Gather Launch",
    slug: "gather-launch",
    description: "Launch meetup",
    venueName: "Main Hall",
    venueAddress: "123 Market St",
    coverImageUrl: null,
    startsAt,
    endsAt,
    registrationOpensAt: null,
    registrationClosesAt: null,
    capacity: 100,
    status: "DRAFT",
    visibility: "PUBLIC",
    createdAt: new Date("2027-01-01T00:00:00.000Z"),
    updatedAt: new Date("2027-01-01T00:00:00.000Z"),
    organization: {
      id: ORG_ID,
      name: "Gather Org",
      slug: "gather-org",
      logoUrl: null,
    },
    _count: {
      registrations: 5,
    },
    ...overrides,
  };
}

describe("events service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateEventSlug", () => {
    it("normalizes title to URL-safe slug", () => {
      expect(generateEventSlug("Gather Conf 2027!!")).toBe("gather-conf-2027");
    });

    it("generates fallback slug when title has no alphanumeric chars", () => {
      expect(generateEventSlug("!!!")).toMatch(/^event-[a-f0-9]{8}$/);
    });
  });

  describe("createDraftEvent", () => {
    it("returns 404 NOT_FOUND when caller is not an active org member", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventNotFoundError);
    });

    it("returns 403 NOT_AUTHORIZED when caller is CHECKIN_STAFF", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      } as never);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventForbiddenError);
    });

    it("rejects endsAt <= startsAt", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T12:00:00.000Z",
          endsAt: "2027-06-01T10:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventValidationError);
    });

    it("rejects non-positive capacity", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "OWNER",
        status: "ACTIVE",
      } as never);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
          capacity: 0,
        })
      ).rejects.toBeInstanceOf(EventValidationError);
    });

    it("rejects invalid registration window (closesAt <= opensAt or closesAt > endsAt)", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
        role: "ADMIN",
        status: "ACTIVE",
      } as never);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
          registrationOpensAt: "2027-05-10T10:00:00.000Z",
          registrationClosesAt: "2027-05-09T10:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventValidationError);

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Event",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
          registrationOpensAt: "2027-05-10T10:00:00.000Z",
          registrationClosesAt: "2027-06-01T13:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventValidationError);
    });

    it("maps Prisma P2002 duplicate slug to 409 CONFLICT", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);
      vi.mocked(prisma.event.create).mockRejectedValueOnce({ code: "P2002" });

      await expect(
        createDraftEvent(USER_ID, ORG_ID, {
          title: "Gather Launch",
          startsAt: "2027-06-01T10:00:00.000Z",
          endsAt: "2027-06-01T12:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventConflictError);
    });

    it("creates a DRAFT event with auto-generated slug", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);
      vi.mocked(prisma.event.create).mockResolvedValueOnce(makeEventRecord() as never);

      const created = await createDraftEvent(USER_ID, ORG_ID, {
        title: "Gather Launch",
        startsAt: "2027-06-01T10:00:00.000Z",
        endsAt: "2027-06-01T12:00:00.000Z",
      });

      expect(created.status).toBe("DRAFT");
      expect(created.slug).toBe("gather-launch");
      expect(created.registeredCount).toBe(5);
    });
  });

  describe("getEventById", () => {
    it("allows anonymous access to PUBLIC + PUBLISHED events", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ visibility: "PUBLIC", status: "PUBLISHED" }) as never
      );

      const event = await getEventById(EVENT_ID, null);
      expect(event.id).toBe(EVENT_ID);
      expect(prisma.organizationMember.findUnique).not.toHaveBeenCalled();
    });

    it("allows anonymous access to UNLISTED + PUBLISHED events", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ visibility: "UNLISTED", status: "PUBLISHED" }) as never
      );

      const event = await getEventById(EVENT_ID, undefined);
      expect(event.id).toBe(EVENT_ID);
    });

    it("returns 404 NOT_FOUND for DRAFT or PRIVATE events without active org membership", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ visibility: "PUBLIC", status: "DRAFT" }) as never
      );
      await expect(getEventById(EVENT_ID, null)).rejects.toBeInstanceOf(EventNotFoundError);

      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ visibility: "PRIVATE", status: "PUBLISHED" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);
      await expect(getEventById(EVENT_ID, USER_ID)).rejects.toBeInstanceOf(EventNotFoundError);
    });

    it("allows CHECKIN_STAFF to read DRAFT/PRIVATE org events", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ visibility: "PRIVATE", status: "DRAFT" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      } as never);

      const event = await getEventById(EVENT_ID, USER_ID);
      expect(event.id).toBe(EVENT_ID);
    });
  });

  describe("updateEvent", () => {
    it("rejects editing CANCELED or COMPLETED events with 409 CONFLICT", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ status: "CANCELED" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "OWNER",
        status: "ACTIVE",
      } as never);

      await expect(updateEvent(USER_ID, EVENT_ID, { title: "New Title" })).rejects.toBeInstanceOf(
        EventConflictError
      );
    });

    it("rejects lowering capacity below existing REGISTERED count", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(makeEventRecord() as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ADMIN",
        status: "ACTIVE",
      } as never);
      vi.mocked(prisma.registration.count).mockResolvedValueOnce(12);

      await expect(updateEvent(USER_ID, EVENT_ID, { capacity: 10 })).rejects.toBeInstanceOf(
        EventConflictError
      );
    });

    it("validates partial date updates against existing event dates", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(makeEventRecord() as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);

      await expect(
        updateEvent(USER_ID, EVENT_ID, {
          startsAt: "2027-06-01T15:00:00.000Z",
        })
      ).rejects.toBeInstanceOf(EventValidationError);
    });
  });

  describe("publishEvent", () => {
    it("rejects publishing non-DRAFT events with 409 CONFLICT", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ status: "PUBLISHED" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "OWNER",
        status: "ACTIVE",
      } as never);

      await expect(publishEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(EventConflictError);
    });

    it("rejects publishing when description or venueName is empty", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ description: "", venueName: "" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);

      await expect(publishEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(EventValidationError);
    });

    it("transitions DRAFT -> PUBLISHED when valid", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(makeEventRecord() as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ORGANIZER",
        status: "ACTIVE",
      } as never);
      vi.mocked(prisma.event.update).mockResolvedValueOnce(
        makeEventRecord({ status: "PUBLISHED" }) as never
      );

      const published = await publishEvent(USER_ID, EVENT_ID);
      expect(published.status).toBe("PUBLISHED");
    });
  });

  describe("cancelEvent", () => {
    it("transitions event to CANCELED and revokes ACTIVE tickets in a transaction", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ status: "PUBLISHED" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ADMIN",
        status: "ACTIVE",
      } as never);

      const mockTx = (
        prisma as unknown as {
          __mockTx: {
            event: { update: ReturnType<typeof vi.fn> };
            ticket: { updateMany: ReturnType<typeof vi.fn> };
          };
        }
      ).__mockTx;

      mockTx.event.update.mockResolvedValueOnce(makeEventRecord({ status: "CANCELED" }));
      mockTx.ticket.updateMany.mockResolvedValueOnce({ count: 3 });

      const canceled = await cancelEvent(USER_ID, EVENT_ID);
      expect(canceled.status).toBe("CANCELED");
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockTx.ticket.updateMany).toHaveBeenCalledWith({
        where: {
          status: "ACTIVE",
          registration: { eventId: EVENT_ID },
        },
        data: { status: "REVOKED" },
      });
    });

    it("rejects canceling already CANCELED or COMPLETED events", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce(
        makeEventRecord({ status: "COMPLETED" }) as never
      );
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "OWNER",
        status: "ACTIVE",
      } as never);

      await expect(cancelEvent(USER_ID, EVENT_ID)).rejects.toBeInstanceOf(EventConflictError);
    });
  });

  describe("listOrganizationEvents & listPublicEvents", () => {
    it("paginates organization events with nextCursor", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      } as never);
      vi.mocked(prisma.event.findMany).mockResolvedValueOnce([
        makeEventRecord({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }),
        makeEventRecord({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
        makeEventRecord({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" }),
      ] as never);

      const result = await listOrganizationEvents(USER_ID, ORG_ID, { limit: 2 });
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    });

    it("lists only PUBLIC + PUBLISHED events and supports upcomingOnly", async () => {
      vi.mocked(prisma.event.findMany).mockResolvedValueOnce([
        makeEventRecord({
          status: "PUBLISHED",
          visibility: "PUBLIC",
          coverImageUrl: "/api/v1/storage/events/22222222-2222-4222-8222-222222222222/cover.png",
        }),
      ] as never);

      const result = await listPublicEvents({ upcomingOnly: "true" as never, limit: 10 });
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.coverImageUrl).toBe(
        "/api/v1/storage/events/22222222-2222-4222-8222-222222222222/cover.png"
      );
      expect(result.nextCursor).toBeNull();
      expect(prisma.event.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            visibility: "PUBLIC",
            status: "PUBLISHED",
            startsAt: expect.objectContaining({ gte: expect.any(Date) }),
          }),
        })
      );
    });
  });
});
