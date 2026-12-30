import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LocalFilesystemStorageProvider,
  StorageError,
  StorageValidationError,
  getStorageProvider,
  validateUpload,
} from "@/server/adapters/storage";
import { resetEnvCacheForTests } from "@/server/env";
import { RATE_LIMIT_POLICIES, resetRateLimitStore } from "@/server/shared/rate-limit";

const { mockTx } = vi.hoisted(() => ({
  mockTx: {
    $queryRaw: vi.fn(),
    organizationMember: {
      findUnique: vi.fn(),
    },
    registration: {
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    ticket: {
      create: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    checkIn: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    event: {
      findUnique: vi.fn(),
    },
    ticket: {
      findUnique: vi.fn(),
    },
    organizationMember: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/server/modules/audit/service", () => ({
  safeRecordAuditLog: vi.fn().mockResolvedValue(undefined),
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/modules/tickets/crypto", () => ({
  generateOpaqueTicketToken: () => "fresh-opaque-token-1234567890",
  hashTicketToken: (token: string) => `hash:${token}`,
  encryptTicketToken: (token: string) => `enc:${token}`,
}));

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/modules/check-in/service", () => ({
  verifyTicket: vi.fn(),
  checkInTicket: vi.fn(),
  listRecentCheckIns: vi.fn(),
  listEventAttendees: vi.fn(),
}));

import { GET as storageGet } from "@/app/api/v1/storage/[...key]/route";
import { POST as verifyPost } from "@/app/api/v1/events/[eventId]/check-ins/verify/route";
import { POST as avatarPost } from "@/app/api/v1/me/avatar/route";
import {
  GET as streamGet,
  maxDuration as streamMaxDuration,
} from "@/app/api/v1/events/[eventId]/stream/route";
import * as sessionModule from "@/server/modules/auth/session";
import * as checkInService from "@/server/modules/check-in/service";
import { registerForEvent, registerGuestForEvent } from "@/server/modules/registrations/service";

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const ORG_ID = "11111111-1111-4111-8111-111111111111";
const REG_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";

const mockAuthSession = {
  user: {
    id: "user-123",
    email: "staff@gather.demo",
    name: "Staff User",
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

describe("Upload magic-byte validation & Vercel storage guard", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    resetEnvCacheForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetEnvCacheForTests();
  });

  it("accepts valid PNG, JPEG, and WebP magic bytes", () => {
    expect(
      validateUpload({
        key: "avatars/u1/a.png",
        contentType: "image/png",
        body: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      }).contentType
    ).toBe("image/png");

    expect(
      validateUpload({
        key: "avatars/u1/a.jpg",
        contentType: "image/jpeg",
        body: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      }).contentType
    ).toBe("image/jpeg");

    expect(
      validateUpload({
        key: "avatars/u1/a.webp",
        contentType: "image/webp",
        body: Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"),
      }).contentType
    ).toBe("image/webp");
  });

  it("rejects spoofed image uploads whose magic bytes do not match MIME type", () => {
    expect(() =>
      validateUpload({
        key: "avatars/u1/fake.png",
        contentType: "image/png",
        body: Buffer.from("<script>alert(1)</script>"),
      })
    ).toThrow(StorageValidationError);

    expect(() =>
      validateUpload({
        key: "avatars/u1/fake.jpg",
        contentType: "image/jpeg",
        body: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      })
    ).toThrow(StorageValidationError);

    expect(() =>
      validateUpload({
        key: "avatars/u1/fake.webp",
        contentType: "image/webp",
        body: Buffer.from("RIFF\x00\x00\x00\x00WAVEfmt ", "latin1"),
      })
    ).toThrow(StorageValidationError);
  });

  it("throws StorageError on Vercel when R2 credentials are missing, but falls back locally when VERCEL is unset", () => {
    vi.stubEnv("R2_ACCOUNT_ID", "");
    vi.stubEnv("R2_ACCESS_KEY_ID", "");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "");
    vi.stubEnv("R2_BUCKET_NAME", "");
    vi.stubEnv("VERCEL", "");
    resetEnvCacheForTests();

    expect(getStorageProvider()).toBeInstanceOf(LocalFilesystemStorageProvider);

    vi.stubEnv("VERCEL", "1");
    expect(() => getStorageProvider()).toThrow(StorageError);
  });

  it("returns 404 from GET /api/v1/storage/[...key] when VERCEL is set", async () => {
    vi.stubEnv("VERCEL", "1");
    const res = await storageGet(new Request("http://localhost/api/v1/storage/avatars/test.png"), {
      params: Promise.resolve({ key: ["avatars", "test.png"] }),
    });
    expect(res.status).toBe(404);
  });
});

describe("Re-registration after cancellation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const publishedEventRow = {
    id: EVENT_ID,
    title: "Gather Summit",
    venueName: "Main Hall",
    venueAddress: "123 Main St",
    startsAt: new Date("2028-06-01T18:00:00.000Z"),
    endsAt: new Date("2028-06-01T21:00:00.000Z"),
    status: "PUBLISHED",
    visibility: "PUBLIC",
    capacity: 100,
    registrationOpensAt: null,
    registrationClosesAt: null,
    organizationId: ORG_ID,
  };

  it("reactivates a CANCELED authenticated registration and reissues its ticket", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([publishedEventRow]);
    mockTx.registration.findUnique.mockResolvedValueOnce({ id: REG_ID, status: "CANCELED" });
    mockTx.registration.count.mockResolvedValueOnce(5);
    mockTx.registration.update.mockResolvedValueOnce({
      id: REG_ID,
      eventId: EVENT_ID,
      status: "REGISTERED",
      registeredAt: new Date("2028-05-02T10:00:00.000Z"),
    });
    mockTx.ticket.upsert.mockResolvedValueOnce({
      id: TICKET_ID,
      status: "ACTIVE",
      issuedAt: new Date("2028-05-02T10:00:00.000Z"),
    });

    const result = await registerForEvent("user-123", EVENT_ID);

    expect(result.registration.status).toBe("REGISTERED");
    expect(result.ticket.status).toBe("ACTIVE");
    expect(mockTx.registration.create).not.toHaveBeenCalled();
    expect(mockTx.registration.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: REG_ID },
        data: expect.objectContaining({ status: "REGISTERED" }),
      })
    );
    expect(mockTx.ticket.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { registrationId: REG_ID },
        update: expect.objectContaining({
          tokenHash: "hash:fresh-opaque-token-1234567890",
          encryptedToken: "enc:fresh-opaque-token-1234567890",
          status: "ACTIVE",
        }),
      })
    );
  });

  it("reactivates a CANCELED guest registration and reissues its ticket", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([publishedEventRow]);
    mockTx.registration.findUnique.mockResolvedValueOnce({ id: REG_ID, status: "CANCELED" });
    mockTx.registration.count.mockResolvedValueOnce(5);
    mockTx.registration.update.mockResolvedValueOnce({
      id: REG_ID,
      eventId: EVENT_ID,
      status: "REGISTERED",
      registeredAt: new Date("2028-05-02T10:00:00.000Z"),
      guestName: "Ada Updated",
      guestEmail: "ada@example.com",
    });
    mockTx.ticket.upsert.mockResolvedValueOnce({
      id: TICKET_ID,
      status: "ACTIVE",
      issuedAt: new Date("2028-05-02T10:00:00.000Z"),
    });

    const result = await registerGuestForEvent(EVENT_ID, {
      guestName: "Ada Updated",
      guestEmail: "ada@example.com",
      referralSource: "Social media",
    });

    expect(result.registration.status).toBe("REGISTERED");
    expect(result.ticket.status).toBe("ACTIVE");
    expect(result.ticket.qrToken).toBe("fresh-opaque-token-1234567890");
    expect(mockTx.registration.create).not.toHaveBeenCalled();
    expect(mockTx.registration.update).toHaveBeenCalledTimes(1);
    expect(mockTx.ticket.upsert).toHaveBeenCalledTimes(1);
  });
});

describe("Endpoint rate limits, 413 guard, and SSE hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    vi.unstubAllEnvs();
  });

  it("rate limits POST /api/v1/events/[eventId]/check-ins/verify with ticketVerify policy", async () => {
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(checkInService.verifyTicket).mockResolvedValue({
      outcome: "VALID",
      ticket: { id: TICKET_ID, status: "ACTIVE" },
      attendee: { name: "Ada" },
      checkedInAt: null,
    });

    const limit = RATE_LIMIT_POLICIES.ticketVerify.limit;
    for (let i = 0; i < limit; i++) {
      const res = await verifyPost(
        new Request(`http://localhost/api/v1/events/${EVENT_ID}/check-ins/verify`, {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.10", "content-type": "application/json" },
          body: JSON.stringify({ token: "opaque-token" }),
        }),
        { params: Promise.resolve({ eventId: EVENT_ID }) }
      );
      expect(res.status).toBe(200);
    }

    const blockedRes = await verifyPost(
      new Request(`http://localhost/api/v1/events/${EVENT_ID}/check-ins/verify`, {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.10", "content-type": "application/json" },
        body: JSON.stringify({ token: "opaque-token" }),
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    expect(blockedRes.status).toBe(429);
    const body = await blockedRes.json();
    expect(body.error.code).toBe("RATE_LIMITED");
  });

  it("rejects oversized Content-Length early with 413 on upload routes", async () => {
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    const res = await avatarPost(
      new Request("http://localhost/api/v1/me/avatar", {
        method: "POST",
        headers: {
          "content-length": String(5 * 1024 * 1024 + 1),
          "x-forwarded-for": "198.51.100.11",
        },
      })
    );
    expect(res.status).toBe(413);
  });

  it("exports maxDuration = 60 on SSE stream route and returns 404 for non-UUID eventId", async () => {
    expect(streamMaxDuration).toBe(60);
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);

    const res = await streamGet(new Request("http://localhost/api/v1/events/not-a-uuid/stream"), {
      params: Promise.resolve({ eventId: "not-a-uuid" }),
    });
    expect(res.status).toBe(404);
  });
});
