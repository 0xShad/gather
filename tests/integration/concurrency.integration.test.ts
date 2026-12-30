import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkInTicket } from "@/server/modules/check-in/service";
import { createDraftEvent, publishEvent } from "@/server/modules/events/service";
import { registerForEvent } from "@/server/modules/registrations/service";
import { getTicketForOwner, revokeTicket } from "@/server/modules/tickets/service";
import {
  assertTestDatabaseConfigured,
  createIntegrationRunContext,
  disconnectTestPrisma,
  getTestPrisma,
  hasTestDatabase,
} from "./setup";

describe.skipIf(!hasTestDatabase)("Live Neon Integration: Concurrency & Integrity Races", () => {
  const ctx = createIntegrationRunContext();

  beforeAll(() => {
    assertTestDatabaseConfigured();
  });

  afterAll(async () => {
    await ctx.cleanup();
    await disconnectTestPrisma();
  });

  it("enforces event capacity under 8 concurrent registerForEvent calls (2 fulfilled, 6 EVENT_FULL)", async () => {
    const owner = await ctx.createUser("cap-owner");
    const org = await ctx.createOrg(owner.id, "cap-org");

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const event = await createDraftEvent(owner.id, org.id, {
      title: "Capacity Race Event",
      description: "Only 2 spots available.",
      venueName: "Small Room",
      startsAt,
      endsAt,
      capacity: 2,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event.id);

    const attendees = await Promise.all(
      Array.from({ length: 8 }, (_, idx) => ctx.createUser(`cap-user-${idx + 1}`))
    );

    const results = await Promise.allSettled(
      attendees.map((user) => registerForEvent(user.id, event.id))
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    expect(fulfilled).toHaveLength(2);
    expect(rejected).toHaveLength(6);
    for (const failure of rejected) {
      expect(failure.reason).toMatchObject({
        status: 409,
        code: "EVENT_FULL",
      });
    }

    const prisma = await getTestPrisma();
    const registeredCount = await prisma.registration.count({
      where: { eventId: event.id, status: "REGISTERED" },
    });
    const activeTicketCount = await prisma.ticket.count({
      where: {
        registration: { eventId: event.id },
        status: "ACTIVE",
      },
    });

    expect(registeredCount).toBe(2);
    expect(activeTicketCount).toBe(2);
  });

  it("prevents duplicate registration under 5 concurrent registerForEvent calls from the same user", async () => {
    const owner = await ctx.createUser("dup-reg-owner");
    const attendee = await ctx.createUser("dup-reg-user");
    const org = await ctx.createOrg(owner.id, "dup-reg-org");

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const event = await createDraftEvent(owner.id, org.id, {
      title: "Open Registration Event",
      description: "Testing duplicate registration race.",
      venueName: "Main Hall",
      startsAt,
      endsAt,
      capacity: 50,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event.id);

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => registerForEvent(attendee.id, event.id))
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const failure of rejected) {
      expect(failure.reason).toMatchObject({
        status: 409,
        code: "ALREADY_REGISTERED",
      });
    }
  });

  it("allows exactly 1 ACCEPTED check-in under 8 concurrent checkInTicket calls for the same token", async () => {
    const owner = await ctx.createUser("checkin-race-owner");
    const attendee = await ctx.createUser("checkin-race-attendee");
    const org = await ctx.createOrg(owner.id, "checkin-race-org");

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const event = await createDraftEvent(owner.id, org.id, {
      title: "Check-In Race Event",
      description: "Testing atomic single-use check-in.",
      venueName: "Gate Alpha",
      startsAt,
      endsAt,
      capacity: 20,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event.id);

    const registration = await registerForEvent(attendee.id, event.id);
    const ownerTicket = await getTicketForOwner(attendee.id, registration.registration.id);
    expect(ownerTicket.qrToken).toBeTruthy();

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, idx) =>
        checkInTicket(owner.id, event.id, {
          token: ownerTicket.qrToken!,
          scannerDeviceId: `scanner-${idx + 1}`,
        })
      )
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(fulfilled[0]!.value.outcome).toBe("ACCEPTED");
    expect(rejected).toHaveLength(7);
    for (const failure of rejected) {
      expect(failure.reason).toMatchObject({
        status: 409,
        code: "TICKET_ALREADY_USED",
      });
    }

    const prisma = await getTestPrisma();
    const checkInCount = await prisma.checkIn.count({
      where: { ticketId: registration.ticket.id },
    });
    const updatedTicket = await prisma.ticket.findUniqueOrThrow({
      where: { id: registration.ticket.id },
      select: { status: true },
    });

    expect(checkInCount).toBe(1);
    expect(updatedTicket.status).toBe("USED");
  });

  it("rejects wrong-event scans (WRONG_EVENT) and revoked tickets (TICKET_REVOKED, qrToken: null)", async () => {
    const owner = await ctx.createUser("wrong-revoked-owner");
    const attendee = await ctx.createUser("wrong-revoked-attendee");
    const org = await ctx.createOrg(owner.id, "wrong-revoked-org");

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const event1 = await createDraftEvent(owner.id, org.id, {
      title: "Event 1",
      description: "Origin event for ticket.",
      venueName: "Room 1",
      startsAt,
      endsAt,
      capacity: 10,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event1.id);

    const event2 = await createDraftEvent(owner.id, org.id, {
      title: "Event 2",
      description: "Different event in same org.",
      venueName: "Room 2",
      startsAt,
      endsAt,
      capacity: 10,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event2.id);

    const registration = await registerForEvent(attendee.id, event1.id);
    const ownerTicket = await getTicketForOwner(attendee.id, registration.registration.id);
    expect(ownerTicket.qrToken).toBeTruthy();

    // Scanning Event 1's ticket against Event 2 fails with WRONG_EVENT
    await expect(
      checkInTicket(owner.id, event2.id, {
        token: ownerTicket.qrToken!,
        scannerDeviceId: "gate-event-2",
      })
    ).rejects.toMatchObject({
      status: 409,
      code: "TICKET_INVALID",
      details: { outcome: "WRONG_EVENT" },
    });

    // Revoking the ticket prevents check-in and hides qrToken from owner
    const revoked = await revokeTicket(owner.id, registration.ticket.id);
    expect(revoked.ticket.status).toBe("REVOKED");

    await expect(
      checkInTicket(owner.id, event1.id, {
        token: ownerTicket.qrToken!,
        scannerDeviceId: "gate-event-1",
      })
    ).rejects.toMatchObject({
      status: 409,
      code: "TICKET_REVOKED",
    });

    const afterRevoke = await getTicketForOwner(attendee.id, registration.registration.id);
    expect(afterRevoke.status).toBe("REVOKED");
    expect(afterRevoke.qrToken).toBeNull();
  });
});
