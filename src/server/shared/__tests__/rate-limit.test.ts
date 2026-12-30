import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  InMemoryRateLimitStore,
  RATE_LIMIT_POLICIES,
  checkRateLimit,
  getClientIdentifier,
} from "../rate-limit";

function makeRequest(headers: Record<string, string> = {}): Request {
  return new Request("https://gather.example.com/api/v1/test", { headers });
}

describe("rate-limit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("extracts client identifier from x-forwarded-for, x-real-ip, or falls back to unknown", () => {
    expect(getClientIdentifier(makeRequest({ "x-forwarded-for": "203.0.113.1, 10.0.0.1" }))).toBe(
      "203.0.113.1"
    );
    expect(getClientIdentifier(makeRequest({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(getClientIdentifier(makeRequest())).toBe("unknown");
  });

  it("allows requests up to the policy limit and blocks with 429 RATE_LIMITED + Retry-After", async () => {
    const store = new InMemoryRateLimitStore();
    const req = makeRequest({ "x-forwarded-for": "203.0.113.10" });
    const limit = RATE_LIMIT_POLICIES.export.limit; // 10

    for (let i = 0; i < limit; i++) {
      const res = await checkRateLimit(req, "export", undefined, store);
      expect(res.allowed).toBe(true);
      expect(res.response).toBeUndefined();
      expect(res.headers["X-RateLimit-Limit"]).toBe(String(limit));
      expect(res.headers["X-RateLimit-Remaining"]).toBe(String(limit - 1 - i));
    }

    const blocked = await checkRateLimit(req, "export", undefined, store);
    expect(blocked.allowed).toBe(false);
    expect(blocked.headers["X-RateLimit-Remaining"]).toBe("0");
    expect(Number(blocked.headers["Retry-After"])).toBeGreaterThanOrEqual(1);
    expect(blocked.response).toBeDefined();
    expect(blocked.response?.status).toBe(429);

    const body = (await blocked.response?.json()) as {
      ok: boolean;
      error: { code: string; message: string };
    };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("RATE_LIMITED");
  });

  it("resets the window after windowMs has elapsed", async () => {
    const store = new InMemoryRateLimitStore();
    const req = makeRequest({ "x-real-ip": "198.51.100.5" });

    for (let i = 0; i < RATE_LIMIT_POLICIES.export.limit; i++) {
      await checkRateLimit(req, "export", undefined, store);
    }

    const blocked = await checkRateLimit(req, "export", undefined, store);
    expect(blocked.allowed).toBe(false);

    vi.advanceTimersByTime(RATE_LIMIT_POLICIES.export.windowMs + 1);

    const afterReset = await checkRateLimit(req, "export", undefined, store);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.headers["X-RateLimit-Remaining"]).toBe(
      String(RATE_LIMIT_POLICIES.export.limit - 1)
    );
  });

  it("isolates rate limits per scopeKey", async () => {
    const store = new InMemoryRateLimitStore();
    const req = makeRequest({ "x-real-ip": "198.51.100.9" });

    for (let i = 0; i < RATE_LIMIT_POLICIES.export.limit; i++) {
      await checkRateLimit(req, "export", "event_1", store);
    }

    const blockedEvent1 = await checkRateLimit(req, "export", "event_1", store);
    expect(blockedEvent1.allowed).toBe(false);

    const allowedEvent2 = await checkRateLimit(req, "export", "event_2", store);
    expect(allowedEvent2.allowed).toBe(true);
  });
});
