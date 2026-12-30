import { describe, expect, it } from "vitest";
import { parseEnv } from "@/server/env";
import { errorResponse, getRequestId, okResponse } from "@/server/shared/http";

describe("env validation", () => {
  it("applies safe defaults when optional phase 1+ variables are omitted", () => {
    const env = parseEnv({});
    expect(env.NODE_ENV).toBe("development");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.TICKET_ENCRYPTION_KEY_VERSION).toBe("v1");
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it("rejects an invalid TICKET_ENCRYPTION_KEY length", () => {
    expect(() =>
      parseEnv({
        TICKET_ENCRYPTION_KEY: "not-64-hex-chars",
      })
    ).toThrow();
  });

  it("accepts a valid 64-hex-char TICKET_ENCRYPTION_KEY", () => {
    const validKey = "a".repeat(64);
    const env = parseEnv({ TICKET_ENCRYPTION_KEY: validKey });
    expect(env.TICKET_ENCRYPTION_KEY).toBe(validKey);
  });

  it("fails closed in production when required secrets are missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
      })
    ).toThrow(/DATABASE_URL/);
  });

  it("fails closed in production when any single required secret is omitted", () => {
    const baseProdEnv = {
      NODE_ENV: "production",
      DATABASE_URL: "https://db.example.com/gather",
      DIRECT_URL: "https://direct.example.com/gather",
      BETTER_AUTH_SECRET: "s".repeat(32),
      BETTER_AUTH_URL: "https://gather.example.com",
      TICKET_ENCRYPTION_KEY: "b".repeat(64),
    };

    for (const missingKey of [
      "DATABASE_URL",
      "DIRECT_URL",
      "BETTER_AUTH_SECRET",
      "BETTER_AUTH_URL",
      "TICKET_ENCRYPTION_KEY",
    ] as const) {
      const candidate = { ...baseProdEnv };
      delete candidate[missingKey];
      expect(() => parseEnv(candidate)).toThrow();
    }

    const valid = parseEnv(baseProdEnv);
    expect(valid.NODE_ENV).toBe("production");
  });

  it("rejects localhost BETTER_AUTH_URL in production", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        DATABASE_URL: "https://db.example.com/gather",
        DIRECT_URL: "https://direct.example.com/gather",
        BETTER_AUTH_SECRET: "s".repeat(32),
        BETTER_AUTH_URL: "http://localhost:3000",
        TICKET_ENCRYPTION_KEY: "b".repeat(64),
      })
    ).toThrow(/BETTER_AUTH_URL/);
  });
});

describe("http response envelopes", () => {
  it("echoes valid incoming x-request-id and sets no-store by default", async () => {
    const req = new Request("http://localhost:3000/api/health", {
      headers: { "x-request-id": "req_123.abc-456" },
    });
    const res = okResponse({ status: "ok" }, { request: req });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toBe("req_123.abc-456");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      requestId: "req_123.abc-456",
      data: { status: "ok" },
    });
  });

  it("replaces unsafe or oversized x-request-id values", () => {
    const malicious = new Request("http://localhost:3000/api/health", {
      headers: { "x-request-id": 'bad header; {"injected":true}' },
    });
    const oversized = new Request("http://localhost:3000/api/health", {
      headers: { "x-request-id": "x".repeat(200) },
    });
    expect(getRequestId(malicious)).not.toContain("injected");
    expect(getRequestId(oversized).length).toBeLessThanOrEqual(128);
  });

  it("wraps standardized error codes with no-store", async () => {
    const res = errorResponse("EVENT_FULL", "This event is at capacity.", { status: 409 });
    expect(res.status).toBe(409);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toEqual({
      code: "EVENT_FULL",
      message: "This event is at capacity.",
    });
  });
});
