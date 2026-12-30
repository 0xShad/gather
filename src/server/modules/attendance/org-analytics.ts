import type { OrganizationRole } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AttendanceForbiddenError, AttendanceNotFoundError } from "./errors";

const ORGANIZER_ROLES = new Set<OrganizationRole>(["OWNER", "ADMIN", "ORGANIZER"]);
const ANALYTICS_WINDOW_DAYS = 14;

export interface DailyActivityPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "Dec 30"
  registrations: number;
  checkIns: number;
}

export interface TopEventMetric {
  id: string;
  title: string;
  startsAt: string;
  status: string;
  registrations: number;
  checkIns: number;
  capacity: number | null;
}

export interface OrgAnalyticsSummaryDto {
  organizationId: string;
  totals: {
    totalEvents: number;
    publishedEvents: number;
    totalRegistrations: number;
    totalCheckIns: number;
    checkInRate: number; // 0..100 integer
  };
  dailySeries: DailyActivityPoint[]; // last 14 days
  topEvents: TopEventMetric[]; // up to 6 events sorted by registrations desc
}

const UTC_MONTH_DAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function getDailyWindowStart(now: Date = new Date()): Date {
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - (ANALYTICS_WINDOW_DAYS - 1)
    )
  );
}

export function buildDailyActivitySeries(
  registrationDates: Date[],
  checkInDates: Date[],
  now: Date = new Date()
): DailyActivityPoint[] {
  const windowStart = getDailyWindowStart(now);
  const regCounts = new Map<string, number>();
  const checkInCounts = new Map<string, number>();

  for (const date of registrationDates) {
    const key = date.toISOString().slice(0, 10);
    regCounts.set(key, (regCounts.get(key) ?? 0) + 1);
  }

  for (const date of checkInDates) {
    const key = date.toISOString().slice(0, 10);
    checkInCounts.set(key, (checkInCounts.get(key) ?? 0) + 1);
  }

  const series: DailyActivityPoint[] = [];
  for (let offset = 0; offset < ANALYTICS_WINDOW_DAYS; offset += 1) {
    const day = new Date(
      Date.UTC(
        windowStart.getUTCFullYear(),
        windowStart.getUTCMonth(),
        windowStart.getUTCDate() + offset
      )
    );
    const dateKey = day.toISOString().slice(0, 10);
    series.push({
      date: dateKey,
      label: UTC_MONTH_DAY_FORMATTER.format(day),
      registrations: regCounts.get(dateKey) ?? 0,
      checkIns: checkInCounts.get(dateKey) ?? 0,
    });
  }

  return series;
}

export async function getOrganizationAnalytics(
  organizationId: string,
  actorUserId: string
): Promise<OrgAnalyticsSummaryDto> {
  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new AttendanceNotFoundError("Organization not found.");
  }

  if (!ORGANIZER_ROLES.has(membership.role)) {
    throw new AttendanceForbiddenError(
      "You do not have permission to access analytics for this organization."
    );
  }

  const now = new Date();
  const windowStart = getDailyWindowStart(now);

  const [events, recentRegistrations, recentCheckIns] = await Promise.all([
    prisma.event.findMany({
      where: { organizationId },
      select: {
        id: true,
        title: true,
        startsAt: true,
        status: true,
        capacity: true,
        _count: {
          select: {
            checkIns: true,
            registrations: {
              where: { status: "REGISTERED" },
            },
          },
        },
      },
    }),
    prisma.registration.findMany({
      where: {
        event: { organizationId },
        status: "REGISTERED",
        registeredAt: { gte: windowStart },
      },
      select: {
        registeredAt: true,
      },
    }),
    prisma.checkIn.findMany({
      where: {
        event: { organizationId },
        checkedInAt: { gte: windowStart },
      },
      select: {
        checkedInAt: true,
      },
    }),
  ]);

  let publishedEvents = 0;
  let totalRegistrations = 0;
  let totalCheckIns = 0;

  const eventMetrics: TopEventMetric[] = events.map((event) => {
    if (event.status === "PUBLISHED") {
      publishedEvents += 1;
    }
    const registrations = event._count.registrations;
    const checkIns = event._count.checkIns;
    totalRegistrations += registrations;
    totalCheckIns += checkIns;

    return {
      id: event.id,
      title: event.title,
      startsAt: event.startsAt.toISOString(),
      status: event.status,
      registrations,
      checkIns,
      capacity: event.capacity,
    };
  });

  eventMetrics.sort((a, b) => b.registrations - a.registrations);
  const topEvents = eventMetrics.slice(0, 6);

  const checkInRate =
    totalRegistrations > 0
      ? Math.min(100, Math.round((totalCheckIns / totalRegistrations) * 100))
      : 0;

  const dailySeries = buildDailyActivitySeries(
    recentRegistrations.map((r) => r.registeredAt),
    recentCheckIns.map((c) => c.checkedInAt),
    now
  );

  return {
    organizationId,
    totals: {
      totalEvents: events.length,
      publishedEvents,
      totalRegistrations,
      totalCheckIns,
      checkInRate,
    },
    dailySeries,
    topEvents,
  };
}
