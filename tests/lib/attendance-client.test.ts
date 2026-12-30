import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  assignEventStaff,
  exportEventAttendeesCsv,
  getEventAnalyticsSummary,
  listEventAttendees,
  listEventStaff,
  listRecentCheckIns,
  removeEventStaff,
} from "@/lib/attendance-client";

function mockFetch(status: number, body: unknown, headers?: Record<string, string>) {
  const fn = vi.fn().mockResolvedValue(
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: headers ?? { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("attendance-client", () => {
  it("fetches event analytics summary", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r1",
      data: {
        eventId: "ev1",
        totalRegistrations: 40,
        canceledRegistrations: 2,
        checkedInCount: 20,
        capacity: 100,
        remainingCapacity: 60,
        attendanceRate: 50,
        recentCheckIns: [],
      },
    });

    const summary = await getEventAnalyticsSummary("ev 1");
    expect(summary.attendanceRate).toBe(50);
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev%201/analytics/summary");
  });

  it("lists event attendees with search and filters", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r2",
      data: { items: [], nextCursor: "c2" },
    });

    const page = await listEventAttendees("ev1", {
      cursor: "c1",
      limit: 25,
      search: "alice",
      status: "REGISTERED",
      checkedIn: true,
    });

    expect(page.nextCursor).toBe("c2");
    expect(fn.mock.calls[0]![0]).toBe(
      "/api/v1/events/ev1/attendees?cursor=c1&limit=25&search=alice&status=REGISTERED&checkedIn=true"
    );
  });

  it("lists recent check-ins", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "r3",
      data: {
        items: [
          {
            id: "ci1",
            ticketId: "t1",
            eventId: "ev1",
            checkedInAt: "2026-01-01T00:00:00.000Z",
            scannerDeviceId: null,
            checkedInBy: { id: "u2", name: "Staff" },
            attendee: { id: "u1", name: "Alice" },
          },
        ],
        nextCursor: null,
      },
    });

    const page = await listRecentCheckIns("ev1", { limit: 10 });
    expect(page.items).toHaveLength(1);
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev1/check-ins/recent?limit=10");
  });

  it("exports attendees CSV and triggers download", async () => {
    const fn = mockFetch(200, "name,email\nAlice,alice@example.com", {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="summit-attendees.csv"',
    });

    const createObjectURL = vi.fn().mockReturnValue("blob:http://localhost/123");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const click = vi.fn();
    const anchor = {
      href: "",
      download: "",
      style: { display: "" },
      click,
    } as unknown as HTMLAnchorElement;
    const appendChild = vi.fn();
    const removeChild = vi.fn();
    vi.stubGlobal("document", {
      createElement: vi.fn().mockReturnValue(anchor),
      body: { appendChild, removeChild },
    });

    const result = await exportEventAttendeesCsv("ev1", { status: "REGISTERED", checkedIn: false });
    expect(result.filename).toBe("summit-attendees.csv");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev1/exports/attendees");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/123");
  });

  it("throws ApiError when CSV export fails", async () => {
    mockFetch(403, {
      ok: false,
      requestId: "r4",
      error: { code: "FORBIDDEN", message: "Not allowed" },
    });

    await expect(exportEventAttendeesCsv("ev1")).rejects.toBeInstanceOf(ApiError);
  });

  it("lists, assigns, and removes event staff", async () => {
    const staffMember = {
      id: "s1",
      eventId: "ev1",
      userId: "u1",
      assignedById: "u0",
      createdAt: "2026-01-01T00:00:00Z",
      user: { id: "u1", name: "Bob", email: "b@x.com", image: null },
    };
    const fn = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, requestId: "r5", data: { staff: [staffMember] } }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, requestId: "r6", data: { staff: staffMember } }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, requestId: "r7", data: { removed: true } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
    vi.stubGlobal("fetch", fn);

    const staff = await listEventStaff("ev1");
    expect(staff).toHaveLength(1);
    expect(staff[0]!.user.name).toBe("Bob");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/events/ev1/staff");

    const assigned = await assignEventStaff("ev1", "u2");
    expect(assigned.id).toBe("s1");
    expect(fn.mock.calls[1]![1]?.method).toBe("POST");

    await removeEventStaff("ev1", "u2");
    expect(fn.mock.calls[2]![0]).toBe("/api/v1/events/ev1/staff/u2");
    expect(fn.mock.calls[2]![1]?.method).toBe("DELETE");
  });
});
