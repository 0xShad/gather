import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH as mePatch } from "@/app/api/v1/me/route";
import { POST as avatarPost } from "@/app/api/v1/me/avatar/route";
import * as storageAdapter from "@/server/adapters/storage";
import { prisma } from "@/server/db/prisma";
import * as sessionModule from "@/server/modules/auth/session";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/server/adapters/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/adapters/storage")>();
  return {
    ...actual,
    getStorageProvider: vi.fn(),
  };
});

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CREATED_AT = new Date("2026-01-01T00:00:00.000Z");

const mockAuthSession = {
  user: {
    id: USER_ID,
    email: "ada@gather.demo",
    name: "Ada Lovelace",
    image: null,
    emailVerified: true,
    createdAt: CREATED_AT,
  },
  session: {
    id: "session-123",
    userId: USER_ID,
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

describe("Profile APIs", () => {
  const putObjectMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(storageAdapter.getStorageProvider).mockReturnValue({
      putObject: putObjectMock,
      deleteObject: vi.fn(),
      getPublicUrl: vi.fn((key: string) => `/api/v1/storage/${key}`),
    });
  });

  describe("PATCH /api/v1/me", () => {
    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const res = await mePatch(
        new Request("http://localhost:3000/api/v1/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Ada Byron" }),
        })
      );

      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("updates profile name when valid and returns 200", async () => {
      const updatedUser = {
        id: USER_ID,
        name: "Ada Byron-King",
        email: "ada@gather.demo",
        image: null,
        emailVerified: true,
        createdAt: CREATED_AT,
      };
      vi.mocked(prisma.user.update).mockResolvedValueOnce(updatedUser as never);

      const res = await mePatch(
        new Request("http://localhost:3000/api/v1/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "  Ada Byron-King  " }),
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { name: "Ada Byron-King" },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          emailVerified: true,
          createdAt: true,
        },
      });

      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.user).toEqual({
        ...updatedUser,
        createdAt: CREATED_AT.toISOString(),
      });
    });

    it.each([
      { label: "digits", name: "Ada 123" },
      { label: "symbols", name: "Ada <script>" },
      { label: "null byte", name: "Ada\0Lovelace" },
      { label: "too short", name: "A" },
    ])("returns 400 VALIDATION_ERROR for name with $label", async ({ name }) => {
      const res = await mePatch(
        new Request("http://localhost:3000/api/v1/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        })
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it("returns 400 BAD_REQUEST on malformed JSON", async () => {
      const res = await mePatch(
        new Request("http://localhost:3000/api/v1/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: "{not-json",
        })
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("BAD_REQUEST");
    });
  });

  describe("POST /api/v1/me/avatar", () => {
    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const formData = new FormData();
      formData.append("file", new File(["png"], "avatar.png", { type: "image/png" }));

      const res = await avatarPost(
        new Request("http://localhost:3000/api/v1/me/avatar", {
          method: "POST",
          body: formData,
        })
      );

      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("uploads a valid PNG avatar and updates user.image", async () => {
      putObjectMock.mockImplementationOnce(async (input: { key: string }) => ({
        key: input.key,
        url: `/api/v1/storage/${input.key}`,
        size: 9,
        contentType: "image/png",
      }));

      const updatedUser = {
        id: USER_ID,
        name: "Ada Lovelace",
        email: "ada@gather.demo",
        image: `/api/v1/storage/avatars/${USER_ID}/mock.png`,
        emailVerified: true,
        createdAt: CREATED_AT,
      };
      vi.mocked(prisma.user.update).mockResolvedValueOnce(updatedUser as never);

      const formData = new FormData();
      const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      formData.append("file", new File([pngBytes], "avatar.png", { type: "image/png" }));

      const res = await avatarPost(
        new Request("http://localhost:3000/api/v1/me/avatar", {
          method: "POST",
          body: formData,
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(putObjectMock).toHaveBeenCalledTimes(1);
      const putArg = putObjectMock.mock.calls[0]![0] as { key: string; contentType: string };
      expect(putArg.key).toMatch(new RegExp(`^avatars/${USER_ID}/[0-9a-f-]+\\.png$`));
      expect(putArg.contentType).toBe("image/png");

      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.key).toBe(putArg.key);
      expect(body.data.url).toBe(`/api/v1/storage/${putArg.key}`);
      expect(body.data.user.id).toBe(USER_ID);
    });

    it("rejects SVG uploads with 400 VALIDATION_ERROR", async () => {
      const formData = new FormData();
      formData.append("file", new File(["<svg/>"], "avatar.svg", { type: "image/svg+xml" }));

      const res = await avatarPost(
        new Request("http://localhost:3000/api/v1/me/avatar", {
          method: "POST",
          body: formData,
        })
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(putObjectMock).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it("rejects oversized files (> 5 MB) with 400 VALIDATION_ERROR", async () => {
      const oversized = new Uint8Array(5 * 1024 * 1024 + 1);
      const formData = new FormData();
      formData.append("file", new File([oversized], "big.png", { type: "image/png" }));

      const res = await avatarPost(
        new Request("http://localhost:3000/api/v1/me/avatar", {
          method: "POST",
          body: formData,
        })
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(putObjectMock).not.toHaveBeenCalled();
    });

    it("returns 400 VALIDATION_ERROR when file field is missing", async () => {
      const formData = new FormData();
      const res = await avatarPost(
        new Request("http://localhost:3000/api/v1/me/avatar", {
          method: "POST",
          body: formData,
        })
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
