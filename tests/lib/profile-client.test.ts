import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { clearClientCache, subscribeCache } from "@/lib/client-cache";
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  getProfile,
  updateProfile,
  uploadAvatar,
} from "@/lib/profile-client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
    )
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  clearClientCache();
  vi.unstubAllGlobals();
});

const SAMPLE_PROFILE = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "ada@gather.demo",
  image: null,
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("profile-client", () => {
  it("exposes expected avatar upload constraints", () => {
    expect(ALLOWED_AVATAR_TYPES).toEqual(["image/png", "image/jpeg", "image/webp"]);
    expect(MAX_AVATAR_BYTES).toBe(5 * 1024 * 1024);
  });

  it("getProfile fetches /api/v1/me and unwraps user", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "req-1",
      data: { user: SAMPLE_PROFILE },
    });

    const profile = await getProfile();
    expect(profile).toEqual(SAMPLE_PROFILE);
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/me");
    expect(fn.mock.calls[0]![1].method).toBe("GET");
    expect(fn.mock.calls[0]![1].credentials).toBe("include");
  });

  it("updateProfile sends PATCH /api/v1/me, unwraps user, and notifies /api/v1/me subscribers", async () => {
    const updated = { ...SAMPLE_PROFILE, name: "Ada Byron" };
    const fn = mockFetch(200, {
      ok: true,
      requestId: "req-2",
      data: { user: updated },
    });

    const listener = vi.fn();
    const unsub = subscribeCache("/api/v1/me", listener);

    const profile = await updateProfile({ name: "Ada Byron" });
    unsub();

    expect(profile).toEqual(updated);
    expect(listener).toHaveBeenCalledWith({ user: updated });
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/me");
    expect(fn.mock.calls[0]![1].method).toBe("PATCH");
    expect(fn.mock.calls[0]![1].body).toBe(JSON.stringify({ name: "Ada Byron" }));
  });

  it("uploadAvatar posts FormData with credentials: include and notifies /api/v1/me subscribers", async () => {
    const updated = {
      ...SAMPLE_PROFILE,
      image: "/api/v1/storage/avatars/user-1/avatar.png",
    };
    const fn = mockFetch(200, {
      ok: true,
      requestId: "req-3",
      data: {
        user: updated,
        url: "/api/v1/storage/avatars/user-1/avatar.png",
        key: "avatars/user-1/avatar.png",
      },
    });

    const listener = vi.fn();
    const unsub = subscribeCache("/api/v1/me", listener);

    const file = new File(["png-bytes"], "avatar.png", { type: "image/png" });
    const result = await uploadAvatar(file);
    unsub();

    expect(result.url).toBe("/api/v1/storage/avatars/user-1/avatar.png");
    expect(result.key).toBe("avatars/user-1/avatar.png");
    expect(result.user).toEqual(updated);
    expect(listener).toHaveBeenCalledWith({ user: updated });
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/me/avatar");
    expect(fn.mock.calls[0]![1].method).toBe("POST");
    expect(fn.mock.calls[0]![1].credentials).toBe("include");
    expect(fn.mock.calls[0]![1].body).toBeInstanceOf(FormData);
  });

  it("uploadAvatar throws ApiError when server returns an error envelope", async () => {
    mockFetch(400, {
      ok: false,
      requestId: "req-4",
      error: {
        code: "VALIDATION_ERROR",
        message: "Unsupported image MIME type.",
      },
    });

    const file = new File(["<svg/>"], "avatar.svg", { type: "image/svg+xml" });
    await expect(uploadAvatar(file)).rejects.toThrow(ApiError);
  });
});
