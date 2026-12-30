import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, InvitationExpiredError, InvitationInvalidError } from "../errors";
import {
  acceptInvitation,
  generateInvitationToken,
  hashInvitationToken,
  inviteMember,
} from "../service";

const mockSendEmail = vi.fn();
const mockOrgFindUnique = vi.fn();
const mockMemberFindUnique = vi.fn();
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
    mockInviteCreate.mockReset();
  });

  it("hashes the token, sets a 72h expiry, sends email, and omits raw token from return value", async () => {
    mockMemberFindUnique.mockResolvedValue({
      organizationId: "org-1",
      userId: "user-1",
      role: "OWNER",
      status: "ACTIVE",
    });
    mockOrgFindUnique.mockResolvedValue({ name: "Gather Conf" });
    mockInviteCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "inv-1",
      ...data,
    }));

    const before = Date.now();
    const result = await inviteMember("user-1", "org-1", {
      email: "  Alice@Example.com ",
      role: "ORGANIZER",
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

  it("rejects invitations when authenticated email does not match", async () => {
    mockInviteFindUnique.mockResolvedValue({
      id: "inv-1",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      email: "alice@example.com",
    });
    await expect(acceptInvitation("u1", "bob@example.com", "valid-token")).rejects.toBeInstanceOf(
      ForbiddenError
    );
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
