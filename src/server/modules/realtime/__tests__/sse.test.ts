import { beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryRealtimeBroadcaster, formatSseEvent } from "../sse";

const mockRequireAuth = vi.fn();
const mockCreateEventAttendanceStream = vi.fn();

vi.mock("@/server/modules/auth/session", async () => {
  const actual = await vi.importActual<typeof import("@/server/modules/auth/session")>(
    "@/server/modules/auth/session"
  );
  return {
    ...actual,
    requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
  };
});

vi.mock("@/server/modules/realtime/sse", async () => {
  const actual = await vi.importActual<typeof import("../sse")>("../sse");
  return {
    ...actual,
    createEventAttendanceStream: (...args: unknown[]) => mockCreateEventAttendanceStream(...args),
  };
});

describe("formatSseEvent", () => {
  it("formats event and JSON data without id", () => {
    const formatted = formatSseEvent("snapshot", { checkedInCount: 5 });
    expect(formatted).toBe('event: snapshot\ndata: {"checkedInCount":5}\n\n');
  });

  it("includes id when provided and handles multi-line string data", () => {
    const formatted = formatSseEvent("update", "line1\nline2", "evt-42");
    expect(formatted).toBe("event: update\nid: evt-42\ndata: line1\ndata: line2\n\n");
  });
});

describe("InMemoryRealtimeBroadcaster", () => {
  it("publishes payloads to subscribed handlers and stops after unsubscribe", () => {
    const broadcaster = new InMemoryRealtimeBroadcaster();
    const received: unknown[] = [];

    const unsubscribe = broadcaster.subscribe("event:evt-1", (payload) => {
      received.push(payload);
    });

    broadcaster.publish("event:evt-1", { type: "check_in", count: 1 });
    broadcaster.publish("event:evt-2", { type: "check_in", count: 99 });
    unsubscribe();
    broadcaster.publish("event:evt-1", { type: "check_in", count: 2 });

    expect(received).toEqual([{ type: "check_in", count: 1 }]);
  });
});

describe("GET /api/v1/events/[eventId]/stream", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthorized requests with 401", async () => {
    const { UnauthorizedError } = await import("@/server/modules/auth/session");
    mockRequireAuth.mockRejectedValueOnce(new UnauthorizedError("Authentication required."));

    const { GET } = await import("@/app/api/v1/events/[eventId]/stream/route");
    const response = await GET(new Request("http://localhost/api/v1/events/evt-1/stream"), {
      params: Promise.resolve({ eventId: "evt-1" }),
    });

    expect(response.status).toBe(401);
  });

  it("rejects non-organizer org members with 403", async () => {
    const { ForbiddenError } = await import("@/server/modules/organizations/errors");
    mockRequireAuth.mockResolvedValueOnce({ user: { id: "user-1" } });
    mockCreateEventAttendanceStream.mockRejectedValueOnce(
      new ForbiddenError("You do not have permission to perform this action.")
    );

    const { GET } = await import("@/app/api/v1/events/[eventId]/stream/route");
    const response = await GET(new Request("http://localhost/api/v1/events/evt-1/stream"), {
      params: Promise.resolve({ eventId: "evt-1" }),
    });

    expect(response.status).toBe(403);
  });

  it("returns SSE headers when authorized", async () => {
    mockRequireAuth.mockResolvedValueOnce({ user: { id: "user-1" } });
    mockCreateEventAttendanceStream.mockResolvedValueOnce(
      new ReadableStream({
        start(controller) {
          controller.close();
        },
      })
    );

    const { GET } = await import("@/app/api/v1/events/[eventId]/stream/route");
    const response = await GET(new Request("http://localhost/api/v1/events/evt-1/stream"), {
      params: Promise.resolve({ eventId: "evt-1" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-transform");
    expect(response.headers.get("X-Accel-Buffering")).toBe("no");
  });
});
