import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelEvent,
  createEvent,
  getEvent,
  listOrgEvents,
  listPublicEvents,
  publishEvent,
  updateEvent,
} from "@/lib/events-client";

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

describe("events-client", () => {
  it("lists public events with query filters", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r1",
      data: { items: [{ id: "ev1", title: "Summit" }], nextCursor: "c2" },
    });

    const page = await listPublicEvents({ q: "summit", upcoming: true, cursor: "c1", limit: 20 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe("c2");
    expect(fn.mock.calls[0]![0]).toBe(
      "/api/v1/public/events?q=summit&upcoming=true&cursor=c1&limit=20"
    );
  });

  it("lists organization events with encoded orgId and status filter", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r2",
      data: { items: [], nextCursor: null },
    });

    await listOrgEvents("org 1", { status: "DRAFT", q: "workshop" });
    expect(fn.mock.calls[0]![0]).toBe(
      "/api/v1/organizations/org%201/events?status=DRAFT&q=workshop"
    );
  });

  it("fetches, creates, updates, publishes, and cancels an event", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r3",
      data: { id: "ev 1", status: "DRAFT" },
    });

    await getEvent("ev 1");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev%201");

    await createEvent("org1", {
      title: "Launch",
      slug: "launch",
      startsAt: "2026-05-01T10:00:00.000Z",
      endsAt: "2026-05-01T12:00:00.000Z",
      capacity: 100,
      visibility: "PUBLIC",
    });
    expect(fn.mock.calls[1]![0]).toBe("/api/v1/organizations/org1/events");
    expect(fn.mock.calls[1]![1].method).toBe("POST");

    await updateEvent("ev1", { title: "Launch v2" });
    expect(fn.mock.calls[2]![0]).toBe("/api/v1/events/ev1");
    expect(fn.mock.calls[2]![1].method).toBe("PATCH");

    await publishEvent("ev1");
    expect(fn.mock.calls[3]![0]).toBe("/api/v1/events/ev1/publish");
    expect(fn.mock.calls[3]![1].method).toBe("POST");

    await cancelEvent("ev1");
    expect(fn.mock.calls[4]![0]).toBe("/api/v1/events/ev1/cancel");
    expect(fn.mock.calls[4]![1].method).toBe("POST");
  });
});
