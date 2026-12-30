import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, getMe, listOrganizations, removeMember, signInEmail } from "@/lib/api-client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("api-client", () => {
  it("unwraps ok envelopes and sends credentials", async () => {
    const fn = mockFetch(200, { ok: true, requestId: "r1", data: { id: "u1", email: "a@b.co" } });
    await expect(getMe()).resolves.toEqual({ id: "u1", email: "a@b.co" });
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/me");
    expect(fn.mock.calls[0]![1].credentials).toBe("include");
  });

  it("throws ApiError with code, requestId and status for error envelopes", async () => {
    mockFetch(403, {
      ok: false,
      requestId: "r2",
      error: { code: "NOT_AUTHORIZED", message: "Nope", details: { a: 1 } },
    });
    const err = await getMe().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      code: "NOT_AUTHORIZED",
      status: 403,
      requestId: "r2",
      message: "Nope",
    });
    expect(err.details).toEqual({ a: 1 });
  });

  it("maps network failures to NETWORK_ERROR", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    await expect(getMe()).rejects.toMatchObject({ code: "NETWORK_ERROR", status: 0 });
  });

  it("handles non-JSON error responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 500 })));
    await expect(getMe()).rejects.toMatchObject({ code: "UNKNOWN_ERROR", status: 500 });
  });

  it("surfaces Better Auth style errors", async () => {
    mockFetch(401, { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" });
    await expect(signInEmail({ email: "a@b.co", password: "x" })).rejects.toMatchObject({
      code: "INVALID_EMAIL_OR_PASSWORD",
      status: 401,
    });
  });

  it("serializes JSON bodies and normalizes organization lists", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r",
      data: { items: [{ id: "o1" }], nextCursor: null },
    });
    await expect(listOrganizations()).resolves.toEqual([{ id: "o1" }]);
    fn.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, requestId: "r", data: {} }), { status: 200 })
    );
    await removeMember("o 1", "m1");
    expect(fn.mock.calls[1]![0]).toBe("/api/v1/organizations/o%201/members/m1");
    expect(fn.mock.calls[1]![1].method).toBe("DELETE");
  });
});
