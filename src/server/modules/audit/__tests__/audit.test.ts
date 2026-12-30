import { afterEach, describe, expect, it, vi } from "vitest";
import {
  recordAuditLog,
  safeRecordAuditLog,
  sanitizeAuditMetadata,
  type AuditLogDbClient,
} from "@/server/modules/audit/service";

describe("audit log service", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("strips secret and PII keys recursively from audit metadata", () => {
    const sanitized = sanitizeAuditMetadata({
      role: "ORGANIZER",
      count: 3,
      email: "user@example.com",
      attendeeEmail: "attendee@example.com",
      phoneNumber: "+15551234567",
      rawToken: "secret-qr-token",
      access_token: "oauth-token",
      clientSecret: "super-secret",
      passwordHash: "hash",
      authorizationHeader: "Bearer xyz",
      sessionCookie: "sid=123",
      apiKey: "key_123",
      nested: {
        keepMe: "ok",
        userEmail: "nested@example.com",
        encryptionKey: "deadbeef",
      },
      items: [
        { ticketId: "t1", token: "should-be-stripped" },
        { ticketId: "t2", status: "ACTIVE" },
      ],
    });

    expect(sanitized).toEqual({
      role: "ORGANIZER",
      count: 3,
      nested: {
        keepMe: "ok",
      },
      items: [{ ticketId: "t1" }, { ticketId: "t2", status: "ACTIVE" }],
    });
  });

  it("returns undefined when metadata is empty after sanitization", () => {
    expect(
      sanitizeAuditMetadata({
        email: "only-pii@example.com",
        token: "only-token",
      })
    ).toBeUndefined();
    expect(sanitizeAuditMetadata(null)).toBeUndefined();
    expect(sanitizeAuditMetadata({})).toBeUndefined();
  });

  it("persists sanitized audit logs using a provided transaction client", async () => {
    const fakeCreated = {
      id: "audit-1",
      organizationId: "org-1",
      eventId: "evt-1",
      actorUserId: "user-1",
      action: "ticket.reissued",
      targetType: "ticket",
      targetId: "ticket-1",
      requestId: "req-1",
      metadata: { reason: "lost_device" },
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };

    const createMock = vi.fn().mockResolvedValue(fakeCreated);
    const tx = {
      auditLog: {
        create: createMock,
      },
    } as unknown as AuditLogDbClient;

    const result = await recordAuditLog(
      {
        organizationId: "org-1",
        eventId: "evt-1",
        actorUserId: "user-1",
        action: "ticket.reissued",
        targetType: "ticket",
        targetId: "ticket-1",
        requestId: "req-1",
        metadata: {
          reason: "lost_device",
          rawToken: "do-not-store",
          email: "do-not-store@example.com",
        },
      },
      tx
    );

    expect(result).toBe(fakeCreated);
    expect(createMock).toHaveBeenCalledWith({
      data: {
        organizationId: "org-1",
        eventId: "evt-1",
        actorUserId: "user-1",
        action: "ticket.reissued",
        targetType: "ticket",
        targetId: "ticket-1",
        requestId: "req-1",
        metadata: { reason: "lost_device" },
      },
    });
  });

  it("never throws from safeRecordAuditLog and logs a safe warning on DB error", async () => {
    const warnMock = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tx = {
      auditLog: {
        create: vi.fn().mockRejectedValue(new Error("DB connection lost")),
      },
    } as unknown as AuditLogDbClient;

    const result = await safeRecordAuditLog(
      {
        action: "event.viewed",
        targetType: "event",
        requestId: "req-safe-1",
        metadata: {
          email: "hidden@example.com",
          token: "hidden-token",
        },
      },
      tx
    );

    expect(result).toBeNull();
    expect(warnMock).toHaveBeenCalledTimes(1);
    const loggedPayload = JSON.stringify(warnMock.mock.calls[0]);
    expect(loggedPayload).not.toContain("hidden@example.com");
    expect(loggedPayload).not.toContain("hidden-token");
  });
});
