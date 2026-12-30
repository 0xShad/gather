import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkInTicket } from "@/server/modules/check-in/service";
import { assignEventStaff } from "@/server/modules/check-in/staff";
import {
  createDraftEvent,
  getEventById,
  listOrganizationEvents,
  publishEvent,
  updateEvent,
} from "@/server/modules/events/service";
import {
  getOrganization,
  listMembers,
  updateOrganization,
} from "@/server/modules/organizations/service";
import { registerForEvent } from "@/server/modules/registrations/service";
import { hashTicketToken } from "@/server/modules/tickets/crypto";
import { getTicketForOwner, revokeTicket } from "@/server/modules/tickets/service";
import {
  assertTestDatabaseConfigured,
  createIntegrationRunContext,
  disconnectTestPrisma,
  getTestPrisma,
  hasTestDatabase,
} from "./setup";

describe.skipIf(!hasTestDatabase)("Live Neon Integration: Cross-Tenant Isolation & RBAC", () => {
  const ctx = createIntegrationRunContext();

  beforeAll(() => {
    assertTestDatabaseConfigured();
  });

  afterAll(async () => {
    await ctx.cleanup();
    await disconnectTestPrisma();
  });

  it("isolates Org B resources from Org A OWNER with 404 NOT_FOUND", async () => {
    const ownerA = await ctx.createUser("owner-a");
    const ownerB = await ctx.createUser("owner-b");

    const orgA = await ctx.createOrg(ownerA.id, "org-a");
    const orgB = await ctx.createOrg(ownerB.id, "org-b");
    expect(orgA.id).not.toBe(orgB.id);

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const draftPrivateEventB = await createDraftEvent(ownerB.id, orgB.id, {
      title: "Org B Secret Summit",
      description: "Internal private event for Org B only.",
      venueName: "HQ Room 404",
      startsAt,
      endsAt,
      visibility: "PRIVATE",
    });

    await expect(getOrganization(ownerA.id, orgB.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    await expect(
      updateOrganization(ownerA.id, orgB.id, { name: "Hijacked Org B" })
    ).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    await expect(listMembers(ownerA.id, orgB.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    await expect(listOrganizationEvents(ownerA.id, orgB.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    await expect(getEventById(draftPrivateEventB.id, ownerA.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("scopes CHECKIN_STAFF to assigned event only and blocks event/ticket mutations with 403", async () => {
    const owner = await ctx.createUser("org-owner");
    const staffUser = await ctx.createUser("checkin-staff");
    const attendee = await ctx.createUser("attendee-staff-test");

    const org = await ctx.createOrg(owner.id, "staff-scope-org");
    await ctx.addOrgMember(org.id, staffUser.id, "CHECKIN_STAFF");

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 3 * 60 * 60 * 1000);

    const event1 = await createDraftEvent(owner.id, org.id, {
      title: "Event One",
      description: "First event with assigned staff.",
      venueName: "Hall A",
      startsAt,
      endsAt,
      capacity: 10,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event1.id);

    const event2 = await createDraftEvent(owner.id, org.id, {
      title: "Event Two",
      description: "Second event without staff assignment.",
      venueName: "Hall B",
      startsAt,
      endsAt,
      capacity: 10,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event2.id);

    // Assign staffUser ONLY to event1
    await assignEventStaff(owner.id, event1.id, { userId: staffUser.id });

    // Attendee registers for both events
    const reg1 = await registerForEvent(attendee.id, event1.id);
    const reg2 = await registerForEvent(attendee.id, event2.id);

    const ticket1 = await getTicketForOwner(attendee.id, reg1.registration.id);
    const ticket2 = await getTicketForOwner(attendee.id, reg2.registration.id);
    expect(ticket1.qrToken).toBeTruthy();
    expect(ticket2.qrToken).toBeTruthy();

    // Staff can check in ticket for assigned event1
    const checkInRes = await checkInTicket(staffUser.id, event1.id, {
      token: ticket1.qrToken!,
      scannerDeviceId: "gate-1",
    });
    expect(checkInRes.outcome).toBe("ACCEPTED");
    expect(checkInRes.checkIn.eventId).toBe(event1.id);

    // Staff gets 403 NOT_AUTHORIZED on unassigned event2 in the same org
    await expect(
      checkInTicket(staffUser.id, event2.id, {
        token: ticket2.qrToken!,
        scannerDeviceId: "gate-2",
      })
    ).rejects.toMatchObject({
      status: 403,
      code: "NOT_AUTHORIZED",
    });

    // Staff cannot updateEvent or revokeTicket (403 NOT_AUTHORIZED)
    await expect(
      updateEvent(staffUser.id, event1.id, { title: "Staff Rename Attempt" })
    ).rejects.toMatchObject({
      status: 403,
      code: "NOT_AUTHORIZED",
    });

    await expect(revokeTicket(staffUser.id, reg2.ticket.id)).rejects.toMatchObject({
      status: 403,
      code: "NOT_AUTHORIZED",
    });
  });

  it("enforces ticket ownership (404 for org owner) and never stores raw qrToken in DB", async () => {
    const owner = await ctx.createUser("owner-ticket-test");
    const attendee = await ctx.createUser("attendee-ticket-test");
    const stranger = await ctx.createUser("stranger-ticket-test");

    const org = await ctx.createOrg(owner.id, "ticket-privacy-org");
    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    const event = await createDraftEvent(owner.id, org.id, {
      title: "Ticket Privacy Event",
      description: "Verifying encrypted QR token storage.",
      venueName: "Main Stage",
      startsAt,
      endsAt,
      capacity: 10,
      visibility: "PUBLIC",
    });
    await publishEvent(owner.id, event.id);

    const registration = await registerForEvent(attendee.id, event.id);

    // Neither Org OWNER nor another user can fetch the attendee's QR ticket
    await expect(getTicketForOwner(owner.id, registration.registration.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    await expect(
      getTicketForOwner(stranger.id, registration.registration.id)
    ).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    // Attendee gets the decrypted qrToken
    const ownerTicket = await getTicketForOwner(attendee.id, registration.registration.id);
    expect(ownerTicket.qrToken).toBeTruthy();
    const rawToken = ownerTicket.qrToken!;

    // Verify DB Ticket row stores SHA-256 hash and AES-256-GCM ciphertext, never raw token
    const prisma = await getTestPrisma();
    const dbTicket = await prisma.ticket.findUniqueOrThrow({
      where: { id: registration.ticket.id },
    });

    expect(dbTicket.tokenHash).toBe(hashTicketToken(rawToken));
    expect(dbTicket.tokenHash).not.toBe(rawToken);
    expect(dbTicket.encryptedToken).not.toBe(rawToken);
    expect(dbTicket.encryptedToken).not.toContain(rawToken);
  });
});
