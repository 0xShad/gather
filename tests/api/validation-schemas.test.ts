import { describe, expect, it } from "vitest";
import {
  acceptInvitationSchema,
  createOrganizationSchema,
  inviteMemberSchema,
  paginationQuerySchema,
  updateOrganizationSchema,
} from "@/server/modules/organizations/schemas";
import {
  createEventSchema,
  listOrganizationEventsQuerySchema,
  updateEventSchema,
} from "@/server/modules/events/schemas";
import {
  checkInTicketSchema,
  listEventAttendeesQuerySchema,
  verifyTicketSchema,
} from "@/server/modules/check-in/schemas";
import { listMyRegistrationsQuerySchema } from "@/server/modules/registrations/schemas";

describe("Server-side Zod schema hardening", () => {
  describe("organizations/schemas", () => {
    it("trims and validates createOrganizationSchema", () => {
      const ok = createOrganizationSchema.safeParse({
        name: "  Acme Org  ",
        slug: "  acme-org  ",
        description: "   ",
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.name).toBe("Acme Org");
        expect(ok.data.slug).toBe("acme-org");
        expect(ok.data.description).toBeUndefined();
      }

      expect(createOrganizationSchema.safeParse({ name: "   ", slug: "acme" }).success).toBe(false);
      expect(createOrganizationSchema.safeParse({ name: "Acme\0", slug: "acme" }).success).toBe(
        false
      );
      expect(createOrganizationSchema.safeParse({ name: "Acme", slug: "acme--org" }).success).toBe(
        false
      );
      expect(
        createOrganizationSchema.safeParse({ name: "Acme", slug: "a".repeat(65) }).success
      ).toBe(false);
    });

    it("normalizes empty description to null in updateOrganizationSchema", () => {
      const ok = updateOrganizationSchema.safeParse({ description: "   " });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.description).toBeNull();
      }
    });

    it("lowercases email in inviteMemberSchema and rejects oversized email", () => {
      const ok = inviteMemberSchema.safeParse({
        email: "  Alice@Example.COM ",
        role: "ORGANIZER",
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.email).toBe("alice@example.com");
      }

      expect(
        inviteMemberSchema.safeParse({
          email: `${"a".repeat(250)}@b.com`,
          role: "ORGANIZER",
        }).success
      ).toBe(false);
    });

    it("enforces token format and bounds in acceptInvitationSchema", () => {
      expect(acceptInvitationSchema.safeParse({ token: "valid_token_123456" }).success).toBe(true);
      expect(acceptInvitationSchema.safeParse({ token: "short" }).success).toBe(false);
      expect(acceptInvitationSchema.safeParse({ token: "bad token with space" }).success).toBe(
        false
      );
      expect(acceptInvitationSchema.safeParse({ token: "a".repeat(257) }).success).toBe(false);
    });

    it("enforces pagination limits and UUID cursor", () => {
      expect(paginationQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
      expect(paginationQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
      expect(paginationQuerySchema.safeParse({ cursor: "not-a-uuid" }).success).toBe(false);
    });
  });

  describe("events/schemas", () => {
    const validEvent = {
      title: "  Tech Summit  ",
      slug: "tech-summit",
      venueAddress: "   ",
      startsAt: "2026-07-01T10:00:00Z",
      endsAt: "2026-07-01T12:00:00Z",
      capacity: 500,
    };

    it("accepts valid event and normalizes empty venueAddress to null", () => {
      const ok = createEventSchema.safeParse(validEvent);
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.title).toBe("Tech Summit");
        expect(ok.data.venueAddress).toBeNull();
      }
    });

    it("rejects whitespace-only title, null bytes, invalid slug, and out-of-range capacity", () => {
      expect(createEventSchema.safeParse({ ...validEvent, title: "   " }).success).toBe(false);
      expect(createEventSchema.safeParse({ ...validEvent, title: "ab" }).success).toBe(false);
      expect(createEventSchema.safeParse({ ...validEvent, title: "Bad\0Title" }).success).toBe(
        false
      );
      expect(createEventSchema.safeParse({ ...validEvent, slug: "-bad-slug" }).success).toBe(false);
      expect(createEventSchema.safeParse({ ...validEvent, capacity: 100_001 }).success).toBe(false);
      expect(createEventSchema.safeParse({ ...validEvent, capacity: 0 }).success).toBe(false);
    });

    it("enforces date ordering on updateEventSchema when both dates provided", () => {
      expect(
        updateEventSchema.safeParse({
          startsAt: "2026-07-01T12:00:00Z",
          endsAt: "2026-07-01T10:00:00Z",
        }).success
      ).toBe(false);
    });

    it("normalizes empty search to undefined and rejects oversized search", () => {
      const ok = listOrganizationEventsQuerySchema.safeParse({ search: "   " });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.search).toBeUndefined();
      }
      expect(listOrganizationEventsQuerySchema.safeParse({ search: "a".repeat(121) }).success).toBe(
        false
      );
    });
  });

  describe("check-in/schemas & registrations/schemas", () => {
    it("enforces ticket token format and scannerDeviceId normalization", () => {
      expect(verifyTicketSchema.safeParse({ token: "valid_qr_token_12345" }).success).toBe(true);
      expect(verifyTicketSchema.safeParse({ token: "short" }).success).toBe(false);
      expect(verifyTicketSchema.safeParse({ token: "has space 1234567890" }).success).toBe(false);

      const ok = checkInTicketSchema.safeParse({
        token: "valid_qr_token_12345",
        scannerDeviceId: "   ",
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.scannerDeviceId).toBeUndefined();
      }
      expect(
        checkInTicketSchema.safeParse({
          token: "valid_qr_token_12345",
          scannerDeviceId: "a".repeat(101),
        }).success
      ).toBe(false);
    });

    it("enforces search & limit bounds in attendee and registration queries", () => {
      expect(listEventAttendeesQuerySchema.safeParse({ search: "a".repeat(121) }).success).toBe(
        false
      );
      expect(listMyRegistrationsQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    });
  });
});
