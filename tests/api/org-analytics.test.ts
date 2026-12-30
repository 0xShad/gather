import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as orgAnalyticsGet } from "@/app/api/v1/organizations/[organizationId]/analytics/route";
import * as sessionModule from "@/server/modules/auth/session";
import { UnauthorizedError } from "@/server/modules/auth/session";
import { prisma } from "@/server/db/prisma";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    organizationMember: {
      findUnique: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
    },
    registration: {
      findMany: vi.fn(),
    },
    checkIn: {
      findMany: vi.fn(),
    },
  },
}));

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "user-org-1";

const mockSession = {
  user: {
    id: USER_ID,
    email: "owner@gather.demo",
    name: "Owner",
    image: null,
    emailVerified: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  session: {
    id: "session-org-1",
    userId: USER_ID,
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

describe("GET /api/v1/organizations/[organizationId]/analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockSession as never);
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      role: "OWNER",
      status: "ACTIVE",
    } as never);
    vi.mocked(prisma.event.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.registration.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.checkIn.findMany).mockResolvedValue([] as never);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(new UnauthorizedError());

    const req = new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/analytics`);
    const res = await orgAnalyticsGet(req, {
      params: Promise.resolve({ organizationId: ORG_ID }),
    });

    expect(res.status).toBe(401);
  });

  it("returns 400 when organizationId is not a valid UUID", async () => {
    const req = new Request("http://localhost:3000/api/v1/organizations/not-a-uuid/analytics");
    const res = await orgAnalyticsGet(req, {
      params: Promise.resolve({ organizationId: "not-a-uuid" }),
    });

    expect(res.status).toBe(400);
  });

  it("returns 404 for non-member or inactive membership", async () => {
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);

    const req = new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/analytics`);
    const res = await orgAnalyticsGet(req, {
      params: Promise.resolve({ organizationId: ORG_ID }),
    });

    expect(res.status).toBe(404);
  });

  it("returns 403 for CHECKIN_STAFF", async () => {
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
      role: "CHECKIN_STAFF",
      status: "ACTIVE",
    } as never);

    const req = new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/analytics`);
    const res = await orgAnalyticsGet(req, {
      params: Promise.resolve({ organizationId: ORG_ID }),
    });

    expect(res.status).toBe(403);
  });

  it("returns 200 with totals, 14-day dailySeries, topEvents, and Cache-Control: no-store for ORGANIZER/OWNER", async () => {
    vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
      role: "ORGANIZER",
      status: "ACTIVE",
    } as never);

    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([
      {
        id: "ev-1",
        title: "Smaller Meetup",
        startsAt: new Date("2026-12-20T10:00:00.000Z"),
        status: "DRAFT",
        capacity: 50,
        _count: { registrations: 10, checkIns: 4 },
      },
      {
        id: "ev-2",
        title: "Flagship Summit",
        startsAt: new Date("2026-12-29T09:00:00.000Z"),
        status: "PUBLISHED",
        capacity: 200,
        _count: { registrations: 40, checkIns: 31 },
      },
    ] as never);

    vi.mocked(prisma.registration.findMany).mockResolvedValueOnce([
      { registeredAt: today },
      { registeredAt: today },
      { registeredAt: yesterday },
    ] as never);

    vi.mocked(prisma.checkIn.findMany).mockResolvedValueOnce([{ checkedInAt: today }] as never);

    const req = new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/analytics`);
    const res = await orgAnalyticsGet(req, {
      params: Promise.resolve({ organizationId: ORG_ID }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.organizationId).toBe(ORG_ID);
    expect(json.data.totals).toEqual({
      totalEvents: 2,
      publishedEvents: 1,
      totalRegistrations: 50,
      totalCheckIns: 35,
      checkInRate: 70,
    });

    expect(json.data.dailySeries).toHaveLength(14);
    const todayKey = today.toISOString().slice(0, 10);
    const todayPoint = json.data.dailySeries.find((pt: { date: string }) => pt.date === todayKey);
    expect(todayPoint).toBeDefined();
    expect(todayPoint.registrations).toBe(2);
    expect(todayPoint.checkIns).toBe(1);

    expect(json.data.topEvents).toHaveLength(2);
    expect(json.data.topEvents[0].id).toBe("ev-2");
    expect(json.data.topEvents[1].id).toBe("ev-1");
  });
});
