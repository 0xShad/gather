import type { OrganizationRole, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import { buildAttendeesCsv, type AttendeeExportRow } from "./csv";
import { AttendanceForbiddenError, AttendanceNotFoundError } from "./errors";
import {
  buildDailyActivitySeries,
  getDailyWindowStart,
  type DailyActivityPoint,
} from "./org-analytics";
import { MAX_CSV_EXPORT_ROWS, type ExportAttendeesInput } from "./schemas";

const ORGANIZER_ROLES = new Set<OrganizationRole>(["OWNER", "ADMIN", "ORGANIZER"]);
const uuidSchema = z.string().uuid();

export interface RecentCheckInDto {
  id: string;
  attendeeName: string;
  checkedInAt: string;
}

export interface EventAnalyticsSummaryDto {
  eventId: string;
  totalRegistrations: number;
  canceledRegistrations: number;
  checkedInCount: number;
  capacity: number | null;
  remainingCapacity: number | null;
  attendanceRate: number;
  recentCheckIns: RecentCheckInDto[];
  dailySeries?: DailyActivityPoint[];
}

export interface ExportEventAttendeesCsvResult {
  csv: string;
  filename: string;
  rowCount: number;
  truncated: boolean;
}

async function requireOrganizerEventAccess(actorUserId: string, eventId: string) {
  if (!uuidSchema.safeParse(eventId).success) {
    throw new AttendanceNotFoundError("Event not found.");
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      slug: true,
      capacity: true,
    },
  });

  if (!event) {
    throw new AttendanceNotFoundError("Event not found.");
  }

  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: event.organizationId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new AttendanceNotFoundError("Event not found.");
  }

  if (!ORGANIZER_ROLES.has(membership.role)) {
    throw new AttendanceForbiddenError(
      "You do not have permission to access attendance analytics or exports for this event."
    );
  }

  return event;
}

export async function getEventAnalyticsSummary(
  actorUserId: string,
  eventId: string
): Promise<EventAnalyticsSummaryDto> {
  const event = await requireOrganizerEventAccess(actorUserId, eventId);
  const now = new Date();
  const windowStart = getDailyWindowStart(now);

  const [
    totalRegistrations,
    canceledRegistrations,
    checkedInCount,
    recentCheckInRows,
    recentRegistrationDates,
    recentCheckInDates,
  ] = await Promise.all([
    prisma.registration.count({
      where: { eventId, status: "REGISTERED" },
    }),
    prisma.registration.count({
      where: { eventId, status: "CANCELED" },
    }),
    prisma.checkIn.count({
      where: { eventId },
    }),
    prisma.checkIn.findMany({
      where: { eventId },
      orderBy: { checkedInAt: "desc" },
      take: 10,
      select: {
        id: true,
        checkedInAt: true,
        ticket: {
          select: {
            registration: {
              select: {
                guestName: true,
                attendee: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.registration.findMany({
      where: {
        eventId,
        status: "REGISTERED",
        registeredAt: { gte: windowStart },
      },
      select: { registeredAt: true },
    }),
    prisma.checkIn.findMany({
      where: {
        eventId,
        checkedInAt: { gte: windowStart },
      },
      select: { checkedInAt: true },
    }),
  ]);

  const capacity = event.capacity;
  const remainingCapacity = capacity !== null ? Math.max(0, capacity - totalRegistrations) : null;
  const attendanceRate =
    totalRegistrations > 0 ? Math.round((checkedInCount / totalRegistrations) * 10000) / 100 : 0;

  const recentCheckIns: RecentCheckInDto[] = recentCheckInRows.map((row) => ({
    id: row.id,
    attendeeName:
      row.ticket.registration.attendee?.name ?? row.ticket.registration.guestName ?? "Guest",
    checkedInAt: row.checkedInAt.toISOString(),
  }));

  const dailySeries = buildDailyActivitySeries(
    (recentRegistrationDates ?? []).map((r) => r.registeredAt),
    (recentCheckInDates ?? []).map((c) => c.checkedInAt),
    now
  );

  return {
    eventId,
    totalRegistrations,
    canceledRegistrations,
    checkedInCount,
    capacity,
    remainingCapacity,
    attendanceRate,
    recentCheckIns,
    dailySeries,
  };
}

export async function exportEventAttendeesCsv(
  actorUserId: string,
  eventId: string,
  filters: ExportAttendeesInput = {},
  requestId?: string
): Promise<ExportEventAttendeesCsvResult> {
  const event = await requireOrganizerEventAccess(actorUserId, eventId);

  const where: Prisma.RegistrationWhereInput = { eventId };

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.checkedIn === true) {
    where.ticket = {
      checkIn: {
        isNot: null,
      },
    };
  } else if (filters.checkedIn === false) {
    where.OR = [
      { ticket: null },
      {
        ticket: {
          checkIn: null,
        },
      },
    ];
  }

  const rows = await prisma.registration.findMany({
    where,
    orderBy: { registeredAt: "asc" },
    take: MAX_CSV_EXPORT_ROWS + 1,
    select: {
      id: true,
      status: true,
      registeredAt: true,
      guestName: true,
      guestEmail: true,
      attendee: {
        select: {
          name: true,
          email: true,
        },
      },
      ticket: {
        select: {
          status: true,
          checkIn: {
            select: {
              checkedInAt: true,
            },
          },
        },
      },
    },
  });

  const truncated = rows.length > MAX_CSV_EXPORT_ROWS;
  const boundedRows = truncated ? rows.slice(0, MAX_CSV_EXPORT_ROWS) : rows;

  const exportRows: AttendeeExportRow[] = boundedRows.map((row) => {
    const checkedInAt = row.ticket?.checkIn?.checkedInAt ?? null;
    return {
      registrationId: row.id,
      attendeeName: row.attendee?.name ?? row.guestName ?? "Guest",
      attendeeEmail: row.attendee?.email ?? row.guestEmail ?? "",
      registrationStatus: row.status,
      registeredAt: row.registeredAt.toISOString(),
      ticketStatus: row.ticket?.status ?? "NONE",
      checkedIn: checkedInAt !== null,
      checkedInAt: checkedInAt ? checkedInAt.toISOString() : null,
    };
  });

  const csv = buildAttendeesCsv(exportRows);

  await safeRecordAuditLog({
    organizationId: event.organizationId,
    eventId,
    actorUserId,
    action: "attendees.exported",
    targetType: "event",
    targetId: eventId,
    requestId: requestId ?? null,
    metadata: {
      rowCount: boundedRows.length,
      truncated,
      statusFilter: filters.status ?? null,
      checkedInFilter: filters.checkedIn ?? null,
    },
  });

  return {
    csv,
    filename: `attendees-${event.slug}.csv`,
    rowCount: boundedRows.length,
    truncated,
  };
}
