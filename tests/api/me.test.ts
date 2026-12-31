import { describe, expect, it, vi } from "vitest";
import { GET as meGet } from "@/app/api/v1/me/route";
import * as sessionModule from "@/server/modules/auth/session";
import * as profileService from "@/server/modules/profile/service";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/modules/profile/service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/profile/service")>();
  return {
    ...actual,
    getUserProfile: vi.fn(),
  };
});

describe("GET /api/v1/me", () => {
  it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
    vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
      new sessionModule.UnauthorizedError()
    );

    const res = await meGet(new Request("http://localhost:3000/api/v1/me"));
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 200 with authoritative DB user profile when authenticated", async () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce({
      user: {
        id: "user-123",
        email: "owner@gather.demo",
        name: "Demo Owner",
        image: null,
        emailVerified: true,
        createdAt,
      },
      session: {
        id: "session-123",
        userId: "user-123",
        expiresAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    });
    vi.mocked(profileService.getUserProfile).mockResolvedValueOnce({
      id: "user-123",
      email: "owner@gather.demo",
      name: "Demo Owner",
      image: "/api/v1/storage/avatars/user-123/fresh.png",
      emailVerified: true,
      createdAt,
    });

    const res = await meGet(new Request("http://localhost:3000/api/v1/me"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(profileService.getUserProfile).toHaveBeenCalledWith("user-123");

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toEqual({
      user: {
        id: "user-123",
        email: "owner@gather.demo",
        name: "Demo Owner",
        image: "/api/v1/storage/avatars/user-123/fresh.png",
        emailVerified: true,
        createdAt: createdAt.toISOString(),
      },
    });
  });

  it("returns 404 NOT_FOUND when profile record does not exist", async () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce({
      user: {
        id: "user-missing",
        email: "missing@gather.demo",
        name: "Missing User",
        image: null,
        emailVerified: true,
        createdAt,
      },
      session: {
        id: "session-123",
        userId: "user-missing",
        expiresAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    });
    vi.mocked(profileService.getUserProfile).mockRejectedValueOnce(
      new profileService.ProfileNotFoundError()
    );

    const res = await meGet(new Request("http://localhost:3000/api/v1/me"));
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("NOT_FOUND");
  });
});
