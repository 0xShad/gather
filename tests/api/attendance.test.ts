import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as analyticsSummaryGet } from "@/app/api/v1/events/[eventId]/analytics/summary/route";
import { POST as attendeesExportPost } from "@/app/api/v1/events/[eventId]/exports/attendees/route";
import * as sessionModule from "@/server/modules/auth/session";
import { prisma } from "@/server/db/prisma";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import { escapeCsvCell, buildAttendeesCsv } from "@/server/modules/attendance/csv";
import {
  getEventAnalyticsSummary,
  exportEventAttendeesCsv,
} from "@/server/modules/attendance/service";
import {
  AttendanceForbiddenError,
  AttendanceNotFoundError,
} from "@/server/modules/attendance/errors";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    event: {
      findUnique: vi.fn(),
    },
    organizationMember: {
      findUnique: vi.fn(),
    },
    registration: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    checkIn: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/server/modules/audit/service", () => ({
  safeRecordAuditLog: vi.fn(),
}));

const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const ORG_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "user-123";

const mockAuthSession = {
  user: {
    id: USER_ID,
    email: "organizer@gather.demo",
    name: "Organizer",
    image: null,
    emailVerified: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  session: {
    id: "session-123",
    userId: USER_ID,
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

describe("Attendance CSV escaping", () => {
  it("neutralizes formula injection prefixes and applies RFC-4180 quoting", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-1234")).toBe("'-1234");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("\tmalicious")).toBe("'\tmalicious");
    expect(escapeCsvCell("\rmalicious")).toBe('"\'\\rmalicious"'.replace("\\r", "\r"));

    expect(escapeCsvCell('Alice, "The Great"')).toBe('"Alice, ""The Great"""');
    expect(escapeCsvCell("Line1\nLine2")).toBe('"Line1\nLine2"');
    expect(escapeCsvCell('=HYPERLINK("http://evil.com","click")')).toBe(
      '"\'=HYPERLINK(""http://evil.com"",""click"")"'
    );
  });

  it("builds CSV with expected headers and escaped rows", () => {
    const csv = buildAttendeesCsv([
      {
        registrationId: "reg-1",
        attendeeName: "=EVIL()",
        attendeeEmail: "alice@example.com",
        registrationStatus: "REGISTERED",
        registeredAt: "2026-01-01T00:00:00.000Z",
        ticketStatus: "ACTIVE",
        checkedIn: true,
        checkedInAt: "2026-01-02T10:00:00.000Z",
      },
    ]);

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "registration_id,attendee_name,attendee_email,registration_status,registered_at,ticket_status,checked_in,checked_in_at"
    );
    expect(lines[1]).toBe(
      "reg-1,'=EVIL(),alice@example.com,REGISTERED,2026-01-01T00:00:00.000Z,ACTIVE,true,2026-01-02T10:00:00.000Z"
    );
  });
});

describe("Attendance analytics & export service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.event.findUnique).mockResolvedValue({
      id: EVENT_ID,
      organizationId: ORG_ID,
      slug: "gather-launch",
      capacity: 100,
    } as never);
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      role: "ORGANIZER",
      status: "ACTIVE",
    } as never);
  });

  it("calculates 0% attendance rate when there are 0 registrations", async () => {
    vi.mocked(prisma.registration.count).mockResolvedValueOnce(0).mockResolvedValueOnce(2);
    vi.mocked(prisma.checkIn.count).mockResolvedValueOnce(0);
    vi.mocked(prisma.checkIn.findMany).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([]);

    const summary = await getEventAnalyticsSummary(USER_ID, EVENT_ID);

    expect(summary).toMatchObject({
      eventId: EVENT_ID,
      totalRegistrations: 0,
      canceledRegistrations: 2,
      checkedInCount: 0,
      capacity: 100,
      remainingCapacity: 100,
      attendanceRate: 0,
      recentCheckIns: [],
    });
    expect(summary.dailySeries).toHaveLength(14);
  });

  it("calculates attendance rate and caps remainingCapacity at 0", async () => {
    vi.mocked(prisma.registration.count).mockResolvedValueOnce(120).mockResolvedValueOnce(5);
    vi.mocked(prisma.checkIn.count).mockResolvedValueOnce(90);
    vi.mocked(prisma.checkIn.findMany)
      .mockResolvedValueOnce([
        {
          id: "chk-1",
          checkedInAt: new Date("2026-01-02T12:00:00.000Z"),
          ticket: {
            registration: {
              attendee: { name: "Alice" },
            },
          },
        },
      ] as never)
      .mockResolvedValueOnce([]);
    vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([]);

    const summary = await getEventAnalyticsSummary(USER_ID, EVENT_ID);

    expect(summary.remainingCapacity).toBe(0);
    expect(summary.attendanceRate).toBe(75);
    expect(summary.recentCheckIns).toEqual([
      {
        id: "chk-1",
        attendeeName: "Alice",
        checkedInAt: "2026-01-02T12:00:00.000Z",
      },
    ]);
  });

  it("rejects CHECKIN_STAFF with 403 NOT_AUTHORIZED", async () => {
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      role: "CHECKIN_STAFF",
      status: "ACTIVE",
    } as never);

    await expect(getEventAnalyticsSummary(USER_ID, EVENT_ID)).rejects.toThrow(
      AttendanceForbiddenError
    );
    await expect(exportEventAttendeesCsv(USER_ID, EVENT_ID, {})).rejects.toThrow(
      AttendanceForbiddenError
    );
  });

  it("rejects non-members with 404 NOT_FOUND", async () => {
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);

    await expect(getEventAnalyticsSummary(USER_ID, EVENT_ID)).rejects.toThrow(
      AttendanceNotFoundError
    );
  });

  it("exports CSV and records audit log", async () => {
    vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([
      {
        id: "reg-1",
        status: "REGISTERED",
        registeredAt: new Date("2026-01-01T00:00:00.000Z"),
        attendee: {
          name: "=CMD('calc')",
          email: "alice@example.com",
        },
        ticket: {
          status: "ACTIVE",
          checkIn: {
            checkedInAt: new Date("2026-01-02T10:00:00.000Z"),
          },
        },
      },
    ] as never);

    const result = await exportEventAttendeesCsv(USER_ID, EVENT_ID, {}, "req-1");

    expect(result.filename).toBe("attendees-gather-launch.csv");
    expect(result.truncated).toBe(false);
    expect(result.rowCount).toBe(1);
    expect(result.csv).toContain("'=CMD('calc')");
    expect(safeRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        eventId: EVENT_ID,
        actorUserId: USER_ID,
        action: "attendees.exported",
        requestId: "req-1",
      })
    );
  });
});

describe("Attendance REST route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession as never);
    vi.mocked(prisma.event.findUnique).mockResolvedValue({
      id: EVENT_ID,
      organizationId: ORG_ID,
      slug: "gather-launch",
      capacity: 50,
    } as never);
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      role: "OWNER",
      status: "ACTIVE",
    } as never);
  });

  it("GET /analytics/summary returns okResponse", async () => {
    vi.mocked(prisma.registration.count).mockResolvedValueOnce(10).mockResolvedValueOnce(1);
    vi.mocked(prisma.checkIn.count).mockResolvedValueOnce(5);
    vi.mocked(prisma.checkIn.findMany).mockResolvedValueOnce([]);

    const req = new Request(`http://localhost/api/v1/events/${EVENT_ID}/analytics/summary`, {
      headers: { "x-request-id": "req-summary-1" },
    });
    const res = await analyticsSummaryGet(req, {
      params: Promise.resolve({ eventId: EVENT_ID }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.attendanceRate).toBe(50);
  });

  it("POST /exports/attendees returns CSV with security headers", async () => {
    vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([]);

    const req = new Request(`http://localhost/api/v1/events/${EVENT_ID}/exports/attendees`, {
      method: "POST",
      headers: { "x-request-id": "req-export-1" },
      body: JSON.stringify({ status: "REGISTERED" }),
    });
    const res = await attendeesExportPost(req, {
      params: Promise.resolve({ eventId: EVENT_ID }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="attendees-gather-launch.csv"'
    );
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-request-id")).toBe("req-export-1");
    expect(res.headers.get("x-export-truncated")).toBe("false");
  });
});
