import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  cancelRegistration,
  checkInTicket,
  classifyCheckInError,
  getRegistrationTicket,
  listMyRegistrations,
  listRecentCheckIns,
  registerForEvent,
  revokeTicket,
} from "@/lib/tickets-client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("tickets-client", () => {
  it("registers for an event via POST", async () => {
    const fn = mockFetch(201, {
      ok: true,
      requestId: "r1",
      data: {
        registration: {
          id: "reg-1",
          eventId: "ev-1",
          status: "REGISTERED",
          registeredAt: "2026-05-01T10:00:00.000Z",
        },
        ticket: {
          id: "t-1",
          status: "ACTIVE",
          issuedAt: "2026-05-01T10:00:00.000Z",
        },
      },
    });

    const result = await registerForEvent("ev 1");
    expect(result.registration.id).toBe("reg-1");
    expect(result.ticket.status).toBe("ACTIVE");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev%201/registrations");
    expect(fn.mock.calls[0]![1].method).toBe("POST");
  });

  it("lists my registrations with cursor pagination", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r2",
      data: { items: [{ id: "reg-1" }], nextCursor: "c2" },
    });

    const page = await listMyRegistrations({ cursor: "c1", limit: 10 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe("c2");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/me/registrations?cursor=c1&limit=10");
  });

  it("fetches and unwraps owner ticket payload", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r3",
      data: {
        ticket: {
          id: "t-1",
          registrationId: "reg 1",
          status: "ACTIVE",
          qrToken: "opaque-token-value",
        },
      },
    });

    const ticket = await getRegistrationTicket("reg 1");
    expect(ticket.id).toBe("t-1");
    expect(ticket.qrToken).toBe("opaque-token-value");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/registrations/reg%201/ticket");
  });

  it("submits check-in and lists recent check-ins", async () => {
    const fn = mockFetch(201, {
      ok: true,
      requestId: "r4",
      data: {
        outcome: "ACCEPTED",
        checkIn: {
          id: "ci-1",
          ticketId: "t-1",
          eventId: "ev-1",
          checkedInAt: "2026-05-01T10:05:00.000Z",
          scannerDeviceId: "web-camera",
        },
        attendee: { name: "Ada Lovelace" },
      },
    });

    const res = await checkInTicket("ev-1", {
      token: "opaque-token",
      scannerDeviceId: "web-camera",
    });
    expect(res.outcome).toBe("ACCEPTED");
    expect(res.attendee.name).toBe("Ada Lovelace");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev-1/check-ins");
    expect(fn.mock.calls[0]![1].method).toBe("POST");

    const fnRecent = mockFetch(200, {
      ok: true,
      requestId: "r5",
      data: { items: [], nextCursor: null },
    });
    await listRecentCheckIns("ev-1", { cursor: "c9", limit: 15 });
    expect(fnRecent.mock.calls[0]![0]).toBe(
      "/api/v1/events/ev-1/check-ins/recent?cursor=c9&limit=15"
    );
  });

  it("classifies check-in errors into unmistakable scanner outcomes", () => {
    expect(
      classifyCheckInError(
        new ApiError({
          code: "TICKET_ALREADY_USED",
          message: "Already used",
          status: 409,
          details: { outcome: "ALREADY_CHECKED_IN", checkedInAt: "2026-05-01T09:00:00.000Z" },
        })
      )
    ).toEqual({
      outcome: "ALREADY_CHECKED_IN",
      message: "Already used",
      checkedInAt: "2026-05-01T09:00:00.000Z",
    });

    expect(
      classifyCheckInError(
        new ApiError({
          code: "TICKET_REVOKED",
          message: "Revoked",
          status: 409,
          details: { outcome: "REVOKED" },
        })
      ).outcome
    ).toBe("REVOKED");

    expect(
      classifyCheckInError(
        new ApiError({
          code: "TICKET_INVALID",
          message: "Different event",
          status: 409,
          details: { outcome: "WRONG_EVENT" },
        })
      ).outcome
    ).toBe("WRONG_EVENT");

    expect(
      classifyCheckInError(
        new ApiError({
          code: "TICKET_INVALID",
          message: "Canceled",
          status: 409,
          details: { outcome: "CANCELED" },
        })
      ).outcome
    ).toBe("CANCELED");

    expect(
      classifyCheckInError(
        new ApiError({
          code: "NOT_AUTHORIZED",
          message: "Forbidden",
          status: 403,
        })
      ).outcome
    ).toBe("NOT_AUTHORIZED");

    expect(
      classifyCheckInError(
        new ApiError({
          code: "NETWORK_ERROR",
          message: "Offline",
          status: 0,
        })
      ).outcome
    ).toBe("NETWORK_ERROR");

    expect(classifyCheckInError(new Error("Connection reset")).outcome).toBe("NETWORK_ERROR");
  });

  it("revokes a ticket via POST", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r6",
      data: {
        ticket: {
          id: "t-1",
          registrationId: "reg-1",
          status: "REVOKED",
          issuedAt: "2026-05-01T10:00:00.000Z",
          expiresAt: null,
        },
      },
    });

    const res = await revokeTicket("t 1");
    expect(res.ticket.status).toBe("REVOKED");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/tickets/t%201/revoke");
    expect(fn.mock.calls[0]![1].method).toBe("POST");
  });

  it("cancels a registration via DELETE", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r7",
      data: {
        registration: {
          id: "reg-1",
          eventId: "ev-1",
          status: "CANCELED",
        },
        ticket: {
          id: "t-1",
          status: "REVOKED",
        },
      },
    });

    const res = await cancelRegistration("reg 1");
    expect(res.registration.status).toBe("CANCELED");
    expect(res.ticket?.status).toBe("REVOKED");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/registrations/reg%201");
    expect(fn.mock.calls[0]![1].method).toBe("DELETE");
  });
});
