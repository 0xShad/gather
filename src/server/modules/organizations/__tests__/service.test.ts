import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestError } from "../errors";
import { listUserOrganizations, updateMember } from "../service";

const mockMemberFindMany = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    organizationMember: {
      findMany: (...args: unknown[]) => mockMemberFindMany(...args),
    },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}));

describe("listUserOrganizations", () => {
  beforeEach(() => {
    mockMemberFindMany.mockReset();
  });

  it("returns paginated items and nextCursor when more rows exist", async () => {
    const now = new Date();
    mockMemberFindMany.mockResolvedValue([
      {
        id: "mem-1",
        role: "OWNER",
        organization: {
          id: "org-1",
          name: "Org 1",
          slug: "org-1",
          description: null,
          createdAt: now,
        },
      },
      {
        id: "mem-2",
        role: "ADMIN",
        organization: {
          id: "org-2",
          name: "Org 2",
          slug: "org-2",
          description: null,
          createdAt: now,
        },
      },
      {
        id: "mem-3",
        role: "ORGANIZER",
        organization: {
          id: "org-3",
          name: "Org 3",
          slug: "org-3",
          description: null,
          createdAt: now,
        },
      },
    ]);

    const page = await listUserOrganizations("user-1", { limit: 2, cursor: "mem-0" });

    expect(mockMemberFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", status: "ACTIVE" },
        take: 3,
        cursor: { id: "mem-0" },
        skip: 1,
      })
    );
    expect(page.items).toHaveLength(2);
    expect(page.items[0]!.id).toBe("org-1");
    expect(page.items[1]!.id).toBe("org-2");
    expect(page.nextCursor).toBe("mem-2");
  });

  it("returns null nextCursor on final page and clamps limit to 100", async () => {
    mockMemberFindMany.mockResolvedValue([]);

    const page = await listUserOrganizations("user-1", { limit: 500 });

    expect(mockMemberFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
      })
    );
    expect(page).toEqual({ items: [], nextCursor: null });
  });

  it("throws BadRequestError on invalid pagination cursor", async () => {
    const err = new Prisma.PrismaClientKnownRequestError("Record not found", {
      code: "P2025",
      clientVersion: "6.0.0",
    });
    mockMemberFindMany.mockRejectedValue(err);

    await expect(listUserOrganizations("user-1", { cursor: "bad-cursor" })).rejects.toBeInstanceOf(
      BadRequestError
    );
  });
});

describe("updateMember", () => {
  beforeEach(() => {
    mockTransaction.mockReset();
  });

  it("runs last-OWNER protection inside a Serializable transaction", async () => {
    const txUpdate = vi.fn();
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationMember: {
          findUnique: vi.fn().mockResolvedValue({
            organizationId: "org-1",
            userId: "user-1",
            role: "OWNER",
            status: "ACTIVE",
          }),
          findFirst: vi.fn().mockResolvedValue({
            id: "mem-1",
            organizationId: "org-1",
            userId: "user-1",
            role: "OWNER",
            status: "ACTIVE",
            user: { email: "owner@example.com", name: "Owner" },
          }),
          count: vi.fn().mockResolvedValue(1),
          update: txUpdate,
        },
      })
    );

    await expect(
      updateMember("user-1", "org-1", "mem-1", { role: "ADMIN" })
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(mockTransaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("allows demoting an OWNER when another ACTIVE OWNER exists", async () => {
    const now = new Date();
    const txUpdate = vi.fn().mockResolvedValue({
      id: "mem-2",
      organizationId: "org-1",
      userId: "user-2",
      role: "ADMIN",
      status: "ACTIVE",
      createdAt: now,
      user: { email: "owner2@example.com", name: "Owner 2" },
    });

    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        organizationMember: {
          findUnique: vi.fn().mockResolvedValue({
            organizationId: "org-1",
            userId: "user-1",
            role: "OWNER",
            status: "ACTIVE",
          }),
          findFirst: vi.fn().mockResolvedValue({
            id: "mem-2",
            organizationId: "org-1",
            userId: "user-2",
            role: "OWNER",
            status: "ACTIVE",
            user: { email: "owner2@example.com", name: "Owner 2" },
          }),
          count: vi.fn().mockResolvedValue(2),
          update: txUpdate,
        },
      })
    );

    const updated = await updateMember("user-1", "org-1", "mem-2", { role: "ADMIN" });

    expect(updated.role).toBe("ADMIN");
    expect(txUpdate).toHaveBeenCalledTimes(1);
  });
});
