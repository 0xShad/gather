import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as guestRegisterPost } from "@/app/api/v1/public/events/[eventId]/registrations/route";

const { mockTx, mockSendEmail } = vi.hoisted(() => ({
  mockTx: {
    $queryRaw: vi.fn(),
    registration: {
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    ticket: {
      create: vi.fn(),
      upsert: vi.fn(),
    },
  },
  mockSendEmail: vi.fn(),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  },
}));

vi.mock("@/server/modules/audit/service", () => ({
  safeRecordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/adapters/email", () => ({
  getEmailProvider: () => ({
    send: mockSendEmail,
  }),
}));

vi.mock("@/server/modules/tickets/crypto", () => ({
  generateOpaqueTicketToken: () => "opaque-guest-qr-token-1234567890",
  hashTicketToken: () => "hashed-token-abc",
  encryptTicketToken: () => "encrypted-token-xyz",
}));

vi.mock("@/server/shared/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const ORG_ID = "11111111-1111-4111-8111-111111111111";
const REG_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "44444444-4444-4444-8444-444444444444";

function makePublishedEventRow(overrides: Record<string, unknown> = {}) {
  return {
    id: EVENT_ID,
    title: "Gather Launch Summit",
    venueName: "Main Hall",
    venueAddress: "123 Market St",
    startsAt: new Date("2028-06-01T18:00:00.000Z"),
    endsAt: new Date("2028-06-01T21:00:00.000Z"),
    status: "PUBLISHED",
    visibility: "PUBLIC",
    capacity: 100,
    registrationOpensAt: null,
    registrationClosesAt: null,
    organizationId: ORG_ID,
    ...overrides,
  };
}

function makePostRequest(body: unknown) {
  return new Request(`http://localhost/api/v1/public/events/${EVENT_ID}/registrations`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/public/events/[eventId]/registrations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendEmail.mockResolvedValue(undefined);
  });

  it("returns 201 with qrToken and Cache-Control: no-store for valid guest registration", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([makePublishedEventRow()]);
    mockTx.registration.findUnique.mockResolvedValueOnce(null);
    mockTx.registration.count.mockResolvedValueOnce(12);
    mockTx.registration.create.mockResolvedValueOnce({
      id: REG_ID,
      eventId: EVENT_ID,
      status: "REGISTERED",
      registeredAt: new Date("2028-05-01T10:00:00.000Z"),
      guestName: "Ada Lovelace",
      guestEmail: "ada@example.com",
    });
    mockTx.ticket.create.mockResolvedValueOnce({
      id: TICKET_ID,
      status: "ACTIVE",
      issuedAt: new Date("2028-05-01T10:00:00.000Z"),
    });

    const res = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "ADA@Example.com",
        referralSource: "Friend or colleague",
        notes: "Excited to attend!",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(body.ok).toBe(true);
    expect(body.data.registration.id).toBe(REG_ID);
    expect(body.data.registration.guestEmail).toBe("ada@example.com");
    expect(body.data.ticket.id).toBe(TICKET_ID);
    expect(body.data.ticket.qrToken).toBe("opaque-guest-qr-token-1234567890");
    expect(mockTx.registration.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          attendeeUserId: null,
          guestName: "Ada Lovelace",
          guestEmail: "ada@example.com",
          referralSource: "Friend or colleague",
          guestNotes: "Excited to attend!",
        }),
      })
    );
  });

  it("returns 400 VALIDATION_ERROR for invalid guest name with digits or symbols", async () => {
    const res = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada 123!",
        guestEmail: "ada@example.com",
        referralSource: "Social media",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 VALIDATION_ERROR for invalid guest email", async () => {
    const res = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "not-an-email",
        referralSource: "Social media",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 409 ALREADY_REGISTERED for duplicate guest email", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([makePublishedEventRow()]);
    mockTx.registration.findUnique.mockResolvedValueOnce({
      id: REG_ID,
      status: "REGISTERED",
    });

    const res = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "ada@example.com",
        referralSource: "Social media",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("ALREADY_REGISTERED");
  });

  it("returns 409 EVENT_FULL when event is at capacity", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([makePublishedEventRow({ capacity: 50 })]);
    mockTx.registration.findUnique.mockResolvedValueOnce(null);
    mockTx.registration.count.mockResolvedValueOnce(50);

    const res = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "ada@example.com",
        referralSource: "Other",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("EVENT_FULL");
  });

  it("returns 404 NOT_FOUND for draft or private events", async () => {
    mockTx.$queryRaw.mockResolvedValueOnce([makePublishedEventRow({ status: "DRAFT" })]);

    const draftRes = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "ada@example.com",
        referralSource: "Other",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const draftBody = await draftRes.json();

    expect(draftRes.status).toBe(404);
    expect(draftBody.error.code).toBe("NOT_FOUND");

    mockTx.$queryRaw.mockResolvedValueOnce([makePublishedEventRow({ visibility: "PRIVATE" })]);

    const privateRes = await guestRegisterPost(
      makePostRequest({
        guestName: "Ada Lovelace",
        guestEmail: "ada@example.com",
        referralSource: "Other",
      }),
      { params: Promise.resolve({ eventId: EVENT_ID }) }
    );
    const privateBody = await privateRes.json();

    expect(privateRes.status).toBe(404);
    expect(privateBody.error.code).toBe("NOT_FOUND");
  });
});
