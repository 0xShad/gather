import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { POST as attendeesExportPost } from "@/app/api/v1/events/[eventId]/exports/attendees/route";
import { POST as registerPost } from "@/app/api/v1/events/[eventId]/registrations/route";
import * as authModule from "@/server/auth/auth";
import * as sessionModule from "@/server/modules/auth/session";
import * as attendanceService from "@/server/modules/attendance/service";
import * as registrationsService from "@/server/modules/registrations/service";
import { RATE_LIMIT_POLICIES, resetRateLimitStore } from "@/server/shared/rate-limit";

vi.mock("@/server/auth/auth", () => ({
  getAuth: vi.fn(),
}));

vi.mock("better-auth/next-js", () => ({
  toNextJsHandler: vi.fn(() => ({
    GET: vi.fn(async () => new Response(JSON.stringify({ session: null }), { status: 200 })),
    POST: vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })),
  })),
}));

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/modules/attendance/service", () => ({
  exportEventAttendeesCsv: vi.fn(),
}));

vi.mock("@/server/modules/registrations/service", () => ({
  registerForEvent: vi.fn(),
}));

const EVENT_ID = "22222222-2222-4222-8222-222222222222";

const mockAuthSession = {
  user: {
    id: "user-123",
    email: "organizer@gather.demo",
    name: "Organizer",
    image: null,
    emailVerified: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  session: {
    id: "session-123",
    userId: "user-123",
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

describe("next.config.ts security headers", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalNodeEnv !== undefined) {
      vi.stubEnv("NODE_ENV", originalNodeEnv);
    }
  });

  it("exports required security headers for /(.*) in non-production without HSTS", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();

    const catchAllRule = headerRules?.find((rule) => rule.source === "/(.*)");
    expect(catchAllRule).toBeDefined();

    const headerMap = Object.fromEntries(
      (catchAllRule?.headers ?? []).map((h) => [h.key, h.value])
    );

    expect(headerMap["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(headerMap["Content-Security-Policy"]).toContain("'unsafe-eval'");
    expect(headerMap["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(headerMap["X-Content-Type-Options"]).toBe("nosniff");
    expect(headerMap["X-Frame-Options"]).toBe("DENY");
    expect(headerMap["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headerMap["Permissions-Policy"]).toBe("camera=(self), microphone=(), geolocation=()");
    expect(headerMap["Strict-Transport-Security"]).toBeUndefined();
    expect(headerRules?.find((rule) => rule.source === "/api/v1/public/:path*")).toBeUndefined();
  });

  it("includes Strict-Transport-Security and omits unsafe-eval in CSP when NODE_ENV is production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const headerRules = await nextConfig.headers?.();
    const catchAllRule = headerRules?.find((rule) => rule.source === "/(.*)");
    const headerMap = Object.fromEntries(
      (catchAllRule?.headers ?? []).map((h) => [h.key, h.value])
    );

    expect(headerMap["Strict-Transport-Security"]).toBe("max-age=31536000; includeSubDomains");
    expect(headerMap["Content-Security-Policy"]).not.toContain("'unsafe-eval'");
    expect(headerMap["Cross-Origin-Opener-Policy"]).toBe("same-origin");
  });
});

describe("API route rate limiting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    vi.unstubAllEnvs();
  });

  it("returns 429 RATE_LIMITED with Retry-After and X-RateLimit-* headers when export limit is exceeded", async () => {
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(attendanceService.exportEventAttendeesCsv).mockResolvedValue({
      csv: "id\r\n",
      filename: "attendees.csv",
      truncated: false,
      rowCount: 0,
    });

    const limit = RATE_LIMIT_POLICIES.export.limit;
    for (let i = 0; i < limit; i++) {
      const res = await attendeesExportPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.10" },
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      expect(res.status).toBe(200);
    }

    const blockedRes = await attendeesExportPost(
      new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.10" },
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
    expect(blockedRes.headers.get("X-RateLimit-Limit")).toBe(String(limit));
    expect(blockedRes.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(blockedRes.headers.get("X-RateLimit-Reset")).toBeTruthy();

    const body = await blockedRes.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(typeof body.requestId).toBe("string");
  });

  it("rate limits POST /api/auth/[...all] without blocking GET session checks", async () => {
    vi.mocked(authModule.getAuth).mockReturnValue({} as ReturnType<typeof authModule.getAuth>);
    const limit = RATE_LIMIT_POLICIES.auth.limit;

    for (let i = 0; i < limit; i++) {
      const res = await authPost(
        new Request("http://localhost/api/auth/sign-in/email", {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.20" },
        })
      );
      expect(res.status).toBe(200);
    }

    const blockedPost = await authPost(
      new Request("http://localhost/api/auth/sign-in/email", {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.20" },
      })
    );
    expect(blockedPost.status).toBe(429);
    const body = await blockedPost.json();
    expect(body.error.code).toBe("RATE_LIMITED");

    const getRes = await authGet(
      new Request("http://localhost/api/auth/get-session", {
        method: "GET",
        headers: { "x-forwarded-for": "203.0.113.20" },
      })
    );
    expect(getRes.status).toBe(200);
  });

  it("bypasses rate limiting when DISABLE_RATE_LIMIT is true in non-production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("DISABLE_RATE_LIMIT", "true");
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(attendanceService.exportEventAttendeesCsv).mockResolvedValue({
      csv: "id\r\n",
      filename: "attendees.csv",
      truncated: false,
      rowCount: 0,
    });

    const attempts = RATE_LIMIT_POLICIES.export.limit + 5;
    for (let i = 0; i < attempts; i++) {
      const res = await attendeesExportPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.30" },
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      expect(res.status).toBe(200);
    }
  });

  it("ignores DISABLE_RATE_LIMIT when NODE_ENV is production or VERCEL is set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DISABLE_RATE_LIMIT", "true");
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(attendanceService.exportEventAttendeesCsv).mockResolvedValue({
      csv: "id\r\n",
      filename: "attendees.csv",
      truncated: false,
      rowCount: 0,
    });

    const limit = RATE_LIMIT_POLICIES.export.limit;
    for (let i = 0; i < limit; i++) {
      const res = await attendeesExportPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
          method: "POST",
          headers: { "x-vercel-forwarded-for": "203.0.113.31" },
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      expect(res.status).toBe(200);
    }

    const blockedRes = await attendeesExportPost(
      new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
        method: "POST",
        headers: { "x-vercel-forwarded-for": "203.0.113.31" },
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    expect(blockedRes.status).toBe(429);
  });
});

describe("Structured redacting logger on unhandled 500 errors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
  });

  it("logs redacted unhandled_route_error and returns 500 INTERNAL_ERROR without leaking secrets", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sessionModule.requireAuth).mockResolvedValueOnce(mockAuthSession);
    const sensitiveError = Object.assign(new Error("Database connection failed"), {
      secret: "super-secret-value",
      token: "Bearer abc.def.ghi",
    });
    vi.mocked(registrationsService.registerForEvent).mockRejectedValueOnce(sensitiveError);

    const res = await registerPost(
      new Request(`http://localhost/api/v1/events/${EVENT_ID}/registrations`, {
        method: "POST",
        headers: {
          "x-request-id": "req-500-test",
          "x-forwarded-for": "203.0.113.40",
        },
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.requestId).toBe("req-500-test");
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("super-secret-value");

    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    const loggedLine = JSON.parse(String(consoleErrorSpy.mock.calls[0]?.[0]));
    expect(loggedLine.level).toBe("error");
    expect(loggedLine.message).toBe("unhandled_route_error");
    expect(loggedLine.requestId).toBe("req-500-test");
    expect(loggedLine.path).toBe(`/api/v1/events/${EVENT_ID}/registrations`);
    expect(loggedLine.error.secret).toBe("[REDACTED]");
    expect(loggedLine.error.token).toBe("[REDACTED]");

    consoleErrorSpy.mockRestore();
  });
});
