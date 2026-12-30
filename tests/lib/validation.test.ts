import { describe, expect, it } from "vitest";
import {
  INPUT_LIMITS,
  slugify,
  validateEmail,
  validateEventForm,
  validateInviteEmail,
  validateName,
  validateOrgDescription,
  validateOrgName,
  validateOrgSlug,
  validatePassword,
  validateSearchQuery,
  validateTicketToken,
} from "@/lib/validation";

describe("src/lib/validation", () => {
  describe("slugify", () => {
    it("converts text to lowercase kebab-case", () => {
      expect(slugify("  Hello World! 2026  ")).toBe("hello-world-2026");
      expect(slugify("Tech---Summit__Austin")).toBe("tech-summitaustin");
      expect(slugify("React & Next.js Meetup")).toBe("react-nextjs-meetup");
    });
  });

  describe("validateName", () => {
    it("accepts valid names", () => {
      expect(validateName("Jane Doe")).toBeNull();
      expect(validateName("  Al  ")).toBeNull();
    });

    it("rejects empty, whitespace-only, null bytes, and oversized names", () => {
      expect(validateName("")).not.toBeNull();
      expect(validateName("   ")).not.toBeNull();
      expect(validateName("A")).not.toBeNull();
      expect(validateName("Jane\0Doe")).not.toBeNull();
      expect(validateName("a".repeat(INPUT_LIMITS.auth.nameMax + 1))).not.toBeNull();
    });
  });

  describe("validateEmail & validateInviteEmail", () => {
    it("accepts valid emails with surrounding whitespace", () => {
      expect(validateEmail("  User@Example.COM ")).toBeNull();
      expect(validateInviteEmail("member@org.io")).toBeNull();
    });

    it("rejects invalid emails, null bytes, and oversized emails", () => {
      expect(validateEmail("")).not.toBeNull();
      expect(validateEmail("   ")).not.toBeNull();
      expect(validateEmail("not-an-email")).not.toBeNull();
      expect(validateEmail("a\0b@example.com")).not.toBeNull();
      expect(validateEmail(`${"a".repeat(250)}@b.com`)).not.toBeNull();
    });
  });

  describe("validatePassword", () => {
    it("enforces login vs signup rules", () => {
      expect(validatePassword("anything", "login")).toBeNull();
      expect(validatePassword("", "login")).not.toBeNull();
      expect(validatePassword("a\0b", "login")).not.toBeNull();

      expect(validatePassword("Secret123", "signup")).toBeNull();
      expect(validatePassword("short1", "signup")).not.toBeNull();
      expect(validatePassword("onlyletters", "signup")).not.toBeNull();
      expect(validatePassword("12345678", "signup")).not.toBeNull();
      expect(validatePassword("a1".repeat(70), "signup")).not.toBeNull();
    });
  });

  describe("organization validators", () => {
    it("validates org name", () => {
      expect(validateOrgName("Acme Events")).toBeNull();
      expect(validateOrgName("   ")).not.toBeNull();
      expect(validateOrgName("A\0B")).not.toBeNull();
      expect(validateOrgName("a".repeat(INPUT_LIMITS.org.nameMax + 1))).not.toBeNull();
    });

    it("validates org slug", () => {
      expect(validateOrgSlug("acme-events-2026")).toBeNull();
      expect(validateOrgSlug("Acme-Events")).not.toBeNull();
      expect(validateOrgSlug("-acme")).not.toBeNull();
      expect(validateOrgSlug("acme--events")).not.toBeNull();
      expect(validateOrgSlug("a\0b")).not.toBeNull();
      expect(validateOrgSlug("a".repeat(INPUT_LIMITS.org.slugMax + 1))).not.toBeNull();
    });

    it("validates org description", () => {
      expect(validateOrgDescription("")).toBeNull();
      expect(validateOrgDescription("A great community")).toBeNull();
      expect(validateOrgDescription("bad\0desc")).not.toBeNull();
      expect(
        validateOrgDescription("a".repeat(INPUT_LIMITS.org.descriptionMax + 1))
      ).not.toBeNull();
    });
  });

  describe("validateTicketToken", () => {
    it("accepts valid URL-safe tokens", () => {
      expect(validateTicketToken("  abcDEF1234567890_-  ")).toBeNull();
    });

    it("rejects short, whitespace-containing, null-byte, or invalid tokens", () => {
      expect(validateTicketToken("")).not.toBeNull();
      expect(validateTicketToken("   ")).not.toBeNull();
      expect(validateTicketToken("short_token")).not.toBeNull();
      expect(validateTicketToken("token with spaces 12345")).not.toBeNull();
      expect(validateTicketToken("token\0withnull12345")).not.toBeNull();
      expect(validateTicketToken("a".repeat(INPUT_LIMITS.scanner.tokenMax + 1))).not.toBeNull();
    });
  });

  describe("validateSearchQuery", () => {
    it("accepts valid queries and rejects null bytes or oversized queries", () => {
      expect(validateSearchQuery("  tech summit  ")).toBeNull();
      expect(validateSearchQuery("bad\0query")).not.toBeNull();
      expect(validateSearchQuery("a".repeat(INPUT_LIMITS.search.queryMax + 1))).not.toBeNull();
    });
  });

  describe("validateEventForm", () => {
    const baseEvent = {
      title: "Gather Launch",
      slug: "gather-launch",
      description: "Annual meetup",
      venueName: "Main Hall",
      venueAddress: "123 Market St",
      startsAt: "2026-06-01T10:00:00Z",
      endsAt: "2026-06-01T12:00:00Z",
      capacity: 100,
      visibility: "PUBLIC",
    };

    it("accepts a valid event form", () => {
      const res = validateEventForm(baseEvent);
      expect(res.valid).toBe(true);
      expect(res.errors).toEqual({});
    });

    it("rejects invalid title, slug, dates, capacity, and null bytes", () => {
      const res = validateEventForm({
        ...baseEvent,
        title: "  ",
        slug: "Invalid_Slug!",
        description: "bad\0text",
        startsAt: "2026-06-01T12:00:00Z",
        endsAt: "2026-06-01T10:00:00Z",
        capacity: 0,
        visibility: "UNKNOWN",
      });
      expect(res.valid).toBe(false);
      expect(res.errors.title).toBeDefined();
      expect(res.errors.slug).toBeDefined();
      expect(res.errors.description).toBeDefined();
      expect(res.errors.endsAt).toBeDefined();
      expect(res.errors.capacity).toBeDefined();
      expect(res.errors.visibility).toBeDefined();
    });
  });
});
