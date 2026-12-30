import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  InvitationExpiredError,
  InvitationInvalidError,
} from "../errors";
import {
  acceptInvitation,
  generateInvitationToken,
  hashInvitationToken,
  inviteMember,
} from "../service";

const mockSendEmail = vi.fn();
const mockOrgFindUnique = vi.fn();
const mockMemberFindUnique = vi.fn();
const mockInviteDeleteMany = vi.fn();
const mockInviteCreate = vi.fn();
const mockInviteFindUnique = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/server/adapters/email", () => ({
  getEmailProvider: () => ({
    send: (...args: unknown[]) => mockSendEmail(...args),
  }),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    organization: {
      findUnique: (...args: unknown[]) => mockOrgFindUnique(...args),
    },
    organizationMember: {
      findUnique: (...args: unknown[]) => mockMemberFindUnique(...args),
    },
    organizationInvitation: {
      create: (...args: unknown[]) => mockInviteCreate(...args),
      findUnique: (...args: unknown[]) => mockInviteFindUnique(...args),
    },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}));

describe("invitation token crypto", () => {
  it("generates high-entropy URL-safe tokens and deterministic SHA-256 hashes", () => {
    const t1 = generateInvitationToken();
    const t2 = generateInvitationToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);

    const h1 = hashInvitationToken(t1);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(hashInvitationToken(t1));
    expect(h1).not.toBe(t1);
  });
});

describe("inviteMember", () => {
  beforeEach(() => {
    mockSendEmail.mockReset();
    mockOrgFindUnique.mockReset();
    mockMemberFindUnique.mockReset();
    mockInviteDeleteMany.mockReset();
    mockInviteCreate.mockReset();
    mockTransaction.mockReset();
  });

  it("dedupes prior pending invites, hashes token, sets 72h expiry, sends email, and omits raw token", async () => {
    mockMemberFindUnique.mockResolvedValue({
      organizationId: "org-1",
      userId: "user-1",
      role: "OWNER",
      status: "ACTIVE",
    });
    mockOrgFindUnique.mockResolvedValue({ name: "Gather Conf" });
    mockInviteDeleteMany.mockResolvedValue({ count: 1 });
    mockInviteCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "inv-1",
      ...data,
    }));
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationInvitation: {
          deleteMany: (...args: unknown[]) => mockInviteDeleteMany(...args),
          create: (...args: unknown[]) => mockInviteCreate(...args),
        },
      })
    );

    const before = Date.now();
    const result = await inviteMember("user-1", "org-1", {
      email: "  Alice@Example.com ",
      role: "ORGANIZER",
    });

    expect(mockInviteDeleteMany).toHaveBeenCalledWith({
      where: {
        organizationId: "org-1",
        email: "alice@example.com",
        acceptedAt: null,
      },
    });

    expect(result).toEqual({
      invitationId: "inv-1",
      email: "alice@example.com",
      role: "ORGANIZER",
      expiresAt: expect.any(Date),
    });
    expect("token" in result).toBe(false);

    const ttlMs = result.expiresAt.getTime() - before;
    expect(ttlMs).toBeGreaterThanOrEqual(71.9 * 60 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(72.1 * 60 * 60 * 1000);

    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    const emailArg = mockSendEmail.mock.calls[0]![0] as { to: string; text: string };
    expect(emailArg.to).toBe("alice@example.com");
    expect(emailArg.text).toContain("/invitations/accept?token=");

    const storedData = mockInviteCreate.mock.calls[0]![0].data as { tokenHash: string };
    expect(storedData.tokenHash).toHaveLength(64);
  });
});

describe("acceptInvitation", () => {
  beforeEach(() => {
    mockInviteFindUnique.mockReset();
    mockTransaction.mockReset();
  });

  it("rejects missing or already-accepted invitations", async () => {
    mockInviteFindUnique.mockResolvedValue(null);
    await expect(acceptInvitation("u1", "a@b.com", "bad-token")).rejects.toBeInstanceOf(
      InvitationInvalidError
    );

    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      acceptedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      email: "a@b.com",
    });
    await expect(acceptInvitation("u1", "a@b.com", "used-token")).rejects.toBeInstanceOf(
      InvitationInvalidError
    );
  });

  it("rejects expired invitations with InvitationExpiredError", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      acceptedAt: null,
      expiresAt: new Date(Date.now() - 1000),
      email: "a@b.com",
    });
    await expect(acceptInvitation("u1", "a@b.com", "expired-token")).rejects.toBeInstanceOf(
      InvitationExpiredError
    );
  });

  it("rejects invitations with generic message when authenticated email does not match", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      email: "alice@example.com",
    });
    await expect(acceptInvitation("u1", "bob@example.com", "valid-token")).rejects.toMatchObject({
      name: ForbiddenError.name,
      message: "You are not authorized to accept this invitation.",
    });
  });

  it("throws ConflictError without consuming invitation if user is already an ACTIVE member", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      organizationId: "org-1",
      role: "ORGANIZER",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      email: "alice@example.com",
    });

    const updateMany = vi.fn();
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationInvitation: { updateMany },
        organizationMember: {
          findUnique: vi.fn().mockResolvedValue({
            id: "mem-1",
            organizationId: "org-1",
            userId: "u1",
            role: "ADMIN",
            status: "ACTIVE",
          }),
        },
      })
    );

    await expect(acceptInvitation("u1", "alice@example.com", "valid-token")).rejects.toBeInstanceOf(
      ConflictError
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("throws ConflictError without consuming invitation if user is a SUSPENDED member", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      organizationId: "org-1",
      role: "ORGANIZER",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      email: "alice@example.com",
    });

    const updateMany = vi.fn();
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationInvitation: { updateMany },
        organizationMember: {
          findUnique: vi.fn().mockResolvedValue({
            id: "mem-1",
            organizationId: "org-1",
            userId: "u1",
            role: "ORGANIZER",
            status: "SUSPENDED",
          }),
        },
      })
    );

    await expect(acceptInvitation("u1", "alice@example.com", "valid-token")).rejects.toBeInstanceOf(
      ConflictError
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("accepts valid invitation case-insensitively and activates membership", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      organizationId: "org-1",
      role: "ORGANIZER",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      email: "alice@example.com",
    });

    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationInvitation: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        organizationMember: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ organizationId: "org-1", role: "ORGANIZER" }),
        },
      })
    );

    const res = await acceptInvitation("u1", "Alice@Example.com", "valid-token");
    expect(res).toEqual({ organizationId: "org-1", role: "ORGANIZER" });
  });
});
