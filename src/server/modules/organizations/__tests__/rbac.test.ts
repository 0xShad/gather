import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestError, ForbiddenError, NotFoundError } from "../errors";
import {
  assertCanInviteRole,
  assertCanRemoveMember,
  assertCanUpdateMember,
  canCheckInAnyOrgEvent,
  canManageEvents,
  canManageMembers,
  canManageOrg,
  requireOrgMembership,
} from "../rbac";

const mockFindUnique = vi.fn();

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    organizationMember: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

describe("organization role helpers", () => {
  it("evaluates role capabilities accurately", () => {
    expect(canManageOrg("OWNER")).toBe(true);
    expect(canManageOrg("ADMIN")).toBe(true);
    expect(canManageOrg("ORGANIZER")).toBe(false);
    expect(canManageOrg("CHECKIN_STAFF")).toBe(false);

    expect(canManageMembers("OWNER")).toBe(true);
    expect(canManageMembers("ADMIN")).toBe(true);
    expect(canManageMembers("ORGANIZER")).toBe(false);

    expect(canManageEvents("OWNER")).toBe(true);
    expect(canManageEvents("ADMIN")).toBe(true);
    expect(canManageEvents("ORGANIZER")).toBe(true);
    expect(canManageEvents("CHECKIN_STAFF")).toBe(false);

    expect(canCheckInAnyOrgEvent("ORGANIZER")).toBe(true);
    expect(canCheckInAnyOrgEvent("CHECKIN_STAFF")).toBe(false);
  });
});

describe("requireOrgMembership", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
  });

  it("returns membership context for ACTIVE members", async () => {
    mockFindUnique.mockResolvedValue({
      organizationId: "org-1",
      userId: "user-1",
      role: "ADMIN",
      status: "ACTIVE",
    });

    const ctx = await requireOrgMembership("user-1", "org-1", ["OWNER", "ADMIN"]);
    expect(ctx).toEqual({
      organizationId: "org-1",
      userId: "user-1",
      role: "ADMIN",
    });
  });

  it("throws 404 NotFoundError for non-members to avoid leaking org existence", async () => {
    mockFindUnique.mockResolvedValue(null);
    await expect(requireOrgMembership("user-1", "org-1")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws 404 NotFoundError for suspended members", async () => {
    mockFindUnique.mockResolvedValue({
      organizationId: "org-1",
      userId: "user-1",
      role: "ORGANIZER",
      status: "SUSPENDED",
    });
    await expect(requireOrgMembership("user-1", "org-1")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws 403 ForbiddenError when role is not in allowedRoles", async () => {
    mockFindUnique.mockResolvedValue({
      organizationId: "org-1",
      userId: "user-1",
      role: "CHECKIN_STAFF",
      status: "ACTIVE",
    });
    await expect(
      requireOrgMembership("user-1", "org-1", ["OWNER", "ADMIN"])
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("RBAC mutation policies", () => {
  it("enforces invitation role rules", () => {
    expect(() => assertCanInviteRole("OWNER", "ADMIN")).not.toThrow();
    expect(() => assertCanInviteRole("ADMIN", "ORGANIZER")).not.toThrow();
    expect(() => assertCanInviteRole("OWNER", "OWNER")).toThrow(BadRequestError);
    expect(() => assertCanInviteRole("ADMIN", "ADMIN")).toThrow(ForbiddenError);
    expect(() => assertCanInviteRole("ORGANIZER", "CHECKIN_STAFF")).toThrow(ForbiddenError);
  });

  it("protects OWNER and ADMIN invariants on member update", () => {
    expect(() =>
      assertCanUpdateMember({
        actorRole: "OWNER",
        targetCurrentRole: "OWNER",
        nextRole: "ADMIN",
        ownerCount: 1,
      })
    ).toThrow(BadRequestError);

    expect(() =>
      assertCanUpdateMember({
        actorRole: "OWNER",
        targetCurrentRole: "OWNER",
        nextStatus: "SUSPENDED",
        ownerCount: 1,
      })
    ).toThrow(BadRequestError);

    expect(() =>
      assertCanUpdateMember({
        actorRole: "OWNER",
        targetCurrentRole: "OWNER",
        nextRole: "ADMIN",
        ownerCount: 2,
      })
    ).not.toThrow();

    expect(() =>
      assertCanUpdateMember({
        actorRole: "ADMIN",
        targetCurrentRole: "ADMIN",
        nextRole: "ORGANIZER",
        ownerCount: 1,
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      assertCanUpdateMember({
        actorRole: "ADMIN",
        targetCurrentRole: "ORGANIZER",
        nextRole: "ADMIN",
        ownerCount: 1,
      })
    ).toThrow(ForbiddenError);

    expect(() =>
      assertCanUpdateMember({
        actorRole: "ADMIN",
        targetCurrentRole: "ORGANIZER",
        nextRole: "CHECKIN_STAFF",
        ownerCount: 1,
      })
    ).not.toThrow();
  });

  it("prevents removing OWNER and restricts ADMIN removal to OWNER", () => {
    expect(() => assertCanRemoveMember("OWNER", "OWNER")).toThrow(ForbiddenError);
    expect(() => assertCanRemoveMember("ADMIN", "ADMIN")).toThrow(ForbiddenError);
    expect(() => assertCanRemoveMember("OWNER", "ADMIN")).not.toThrow();
    expect(() => assertCanRemoveMember("ADMIN", "ORGANIZER")).not.toThrow();
  });
});
