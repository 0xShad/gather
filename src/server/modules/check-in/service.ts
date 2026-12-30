import { Prisma, RegistrationStatus, TicketStatus } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { recordAuditLog } from "@/server/modules/audit/service";
import { hashTicketToken } from "@/server/modules/tickets/crypto";
import {
  CheckInValidationError,
  TicketAlreadyUsedError,
  TicketInvalidError,
  TicketRevokedError,
} from "./errors";
import {
  checkInTicketSchema,
  listEventAttendeesQuerySchema,
  listRecentCheckInsQuerySchema,
  verifyTicketSchema,
} from "./schemas";
import { requireEventCheckInAccess } from "./staff";

export type VerifyTicketOutcome =
  | "VALID"
  | "ALREADY_CHECKED_IN"
  | "INVALID"
  | "WRONG_EVENT"
  | "REVOKED"
  | "CANCELED"
  | "NOT_ELIGIBLE";

export interface VerifyTicketResult {
  outcome: VerifyTicketOutcome;
  ticket: {
    id: string;
    status: TicketStatus;
  } | null;
  attendee: {
    name: string;
  } | null;
  checkedInAt: Date | null;
}

export interface CheckInTicketResult {
  outcome: "ACCEPTED";
  checkIn: {
    id: string;
    ticketId: string;
    eventId: string;
    checkedInAt: Date;
    scannerDeviceId: string | null;
  };
  attendee: {
    name: string;
  };
}

export interface RecentCheckInItem {
  id: string;
  ticketId: string;
  eventId: string;
  checkedInAt: Date;
  scannerDeviceId: string | null;
  checkedInBy: {
    id: string;
    name: string;
  };
  attendee: {
    id: string;
    name: string;
  };
}

export interface PaginatedRecentCheckInsResult {
  items: RecentCheckInItem[];
  nextCursor: string | null;
}

export interface EventAttendeeItem {
  registrationId: string;
  status: RegistrationStatus;
  registeredAt: Date;
  attendee: {
    id: string;
    name: string;
    email: string;
  };
  ticket: {
    id: string;
    status: TicketStatus;
  } | null;
  checkIn: {
    id: string;
    checkedInAt: Date;
    scannerDeviceId: string | null;
  } | null;
}

export interface PaginatedEventAttendeesResult {
  items: EventAttendeeItem[];
  nextCursor: string | null;
}

const ticketLookupSelect = {
  id: true,
  status: true,
  expiresAt: true,
  registration: {
    select: {
      id: true,
      eventId: true,
      status: true,
      guestName: true,
      attendee: {
        select: {
          id: true,
          name: true,
        },
      },
      event: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  },
  checkIn: {
    select: {
      id: true,
      checkedInAt: true,
      scannerDeviceId: true,
    },
  },
} satisfies Prisma.TicketSelect;

function isPrismaUniqueConstraintError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2002";
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function maskEmail(email: string): string {
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) {
    return "***";
  }
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***${domain}`;
}

/**
 * Verifies an opaque QR ticket token for an event without consuming it.
 * Never logs or persists the raw token.
 */
export async function verifyTicket(
  actorUserId: string,
  eventId: string,
  input: unknown
): Promise<VerifyTicketResult> {
  const access = await requireEventCheckInAccess(actorUserId, eventId);

  const parsed = verifyTicketSchema.safeParse(input);
  if (!parsed.success) {
    throw new CheckInValidationError(
      "Invalid ticket verification payload.",
      parsed.error.flatten()
    );
  }

  const tokenHash = hashTicketToken(parsed.data.token);
  const ticket = await prisma.ticket.findUnique({
    where: { tokenHash },
    select: ticketLookupSelect,
  });

  if (!ticket) {
    return {
      outcome: "INVALID",
      ticket: null,
      attendee: null,
      checkedInAt: null,
    };
  }

  if (ticket.registration.eventId !== access.eventId) {
    return {
      outcome: "WRONG_EVENT",
      ticket: null,
      attendee: null,
      checkedInAt: null,
    };
  }

  const attendee = {
    name: ticket.registration.attendee?.name ?? ticket.registration.guestName ?? "Guest",
  };
  const ticketSummary = { id: ticket.id, status: ticket.status };

  if (ticket.status === "REVOKED") {
    return {
      outcome: "REVOKED",
      ticket: ticketSummary,
      attendee,
      checkedInAt: null,
    };
  }

  if (
    ticket.registration.status === "CANCELED" ||
    ticket.registration.event.status === "CANCELED"
  ) {
    return {
      outcome: "CANCELED",
      ticket: ticketSummary,
      attendee,
      checkedInAt: null,
    };
  }

  if (ticket.checkIn || ticket.status === "USED") {
    return {
      outcome: "ALREADY_CHECKED_IN",
      ticket: ticketSummary,
      attendee,
      checkedInAt: ticket.checkIn?.checkedInAt ?? null,
    };
  }

  const isExpired = ticket.expiresAt !== null && ticket.expiresAt <= new Date();
  if (
    ticket.registration.status !== "REGISTERED" ||
    ticket.registration.event.status !== "PUBLISHED" ||
    isExpired
  ) {
    return {
      outcome: "NOT_ELIGIBLE",
      ticket: ticketSummary,
      attendee,
      checkedInAt: null,
    };
  }

  return {
    outcome: "VALID",
    ticket: ticketSummary,
    attendee,
    checkedInAt: null,
  };
}

/**
 * Atomically checks in a ticket inside a PostgreSQL transaction.
 * Enforces exactly-once check-in via `check_ins.ticket_id` unique constraint and
 * maps concurrent `P2002` race violations cleanly to `409 TICKET_ALREADY_USED`.
 */
export async function checkInTicket(
  actorUserId: string,
  eventId: string,
  input: unknown,
  requestId?: string
): Promise<CheckInTicketResult> {
  const access = await requireEventCheckInAccess(actorUserId, eventId);

  const parsed = checkInTicketSchema.safeParse(input);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid check-in payload.", parsed.error.flatten());
  }

  const tokenHash = hashTicketToken(parsed.data.token);

  try {
    return await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { tokenHash },
        select: ticketLookupSelect,
      });

      if (!ticket) {
        throw new TicketInvalidError("Ticket is invalid.", 404, { outcome: "INVALID" });
      }

      if (ticket.registration.eventId !== access.eventId) {
        throw new TicketInvalidError("Ticket belongs to a different event.", 409, {
          outcome: "WRONG_EVENT",
        });
      }

      if (ticket.status === "REVOKED") {
        throw new TicketRevokedError("Ticket has been revoked.", { outcome: "REVOKED" });
      }

      if (
        ticket.registration.status === "CANCELED" ||
        ticket.registration.event.status === "CANCELED"
      ) {
        throw new TicketInvalidError("Registration or event has been canceled.", 409, {
          outcome: "CANCELED",
        });
      }

      if (ticket.checkIn || ticket.status === "USED") {
        throw new TicketAlreadyUsedError("Ticket has already been checked in.", {
          outcome: "ALREADY_CHECKED_IN",
          checkedInAt: ticket.checkIn?.checkedInAt?.toISOString() ?? null,
        });
      }

      const isExpired = ticket.expiresAt !== null && ticket.expiresAt <= new Date();
      if (
        ticket.registration.status !== "REGISTERED" ||
        ticket.registration.event.status !== "PUBLISHED" ||
        isExpired
      ) {
        throw new TicketInvalidError("Ticket is not eligible for check-in.", 409, {
          outcome: "NOT_ELIGIBLE",
        });
      }

      const ticketUpdate = await tx.ticket.updateMany({
        where: { id: ticket.id, status: "ACTIVE" },
        data: { status: "USED" },
      });

      if (ticketUpdate.count !== 1) {
        const latest = await tx.ticket.findUnique({
          where: { id: ticket.id },
          select: {
            status: true,
            checkIn: {
              select: { checkedInAt: true },
            },
          },
        });
        if (latest?.status === "REVOKED") {
          throw new TicketRevokedError("Ticket has been revoked.", { outcome: "REVOKED" });
        }
        throw new TicketAlreadyUsedError("Ticket has already been checked in.", {
          outcome: "ALREADY_CHECKED_IN",
          checkedInAt: latest?.checkIn?.checkedInAt?.toISOString() ?? null,
        });
      }

      const checkIn = await tx.checkIn.create({
        data: {
          ticketId: ticket.id,
          eventId: access.eventId,
          checkedInById: actorUserId,
          scannerDeviceId: parsed.data.scannerDeviceId ?? null,
        },
        select: {
          id: true,
          ticketId: true,
          eventId: true,
          checkedInAt: true,
          scannerDeviceId: true,
        },
      });

      await recordAuditLog(
        {
          organizationId: access.organizationId,
          eventId: access.eventId,
          actorUserId,
          action: "ticket.checked_in",
          targetType: "ticket",
          targetId: ticket.id,
          requestId: requestId ?? null,
          metadata: {
            checkInId: checkIn.id,
            scannerDeviceId: checkIn.scannerDeviceId,
          },
        },
        tx
      );

      return {
        outcome: "ACCEPTED" as const,
        checkIn,
        attendee: {
          name: ticket.registration.attendee?.name ?? ticket.registration.guestName ?? "Guest",
        },
      };
    });
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      const existing = await prisma.ticket.findUnique({
        where: { tokenHash },
        select: {
          checkIn: {
            select: {
              checkedInAt: true,
            },
          },
        },
      });

      throw new TicketAlreadyUsedError("Ticket has already been checked in.", {
        outcome: "ALREADY_CHECKED_IN",
        checkedInAt: existing?.checkIn?.checkedInAt?.toISOString() ?? null,
      });
    }
    throw error;
  }
}

export async function listRecentCheckIns(
  actorUserId: string,
  eventId: string,
  rawQuery: unknown
): Promise<PaginatedRecentCheckInsResult> {
  const access = await requireEventCheckInAccess(actorUserId, eventId);

  const parsed = listRecentCheckInsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid recent check-ins query.", parsed.error.flatten());
  }

  const { cursor, limit } = parsed.data;

  const rows = await prisma.checkIn.findMany({
    where: { eventId: access.eventId },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: [{ checkedInAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      ticketId: true,
      eventId: true,
      checkedInAt: true,
      scannerDeviceId: true,
      checkedInBy: {
        select: {
          id: true,
          name: true,
        },
      },
      ticket: {
        select: {
          registration: {
            select: {
              id: true,
              guestName: true,
              attendee: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? page[page.length - 1]!.id : null;

  return {
    items: page.map((row) => ({
      id: row.id,
      ticketId: row.ticketId,
      eventId: row.eventId,
      checkedInAt: row.checkedInAt,
      scannerDeviceId: row.scannerDeviceId,
      checkedInBy: row.checkedInBy,
      attendee: row.ticket.registration.attendee ?? {
        id: row.ticket.registration.id,
        name: row.ticket.registration.guestName ?? "Guest",
      },
    })),
    nextCursor,
  };
}

export async function listEventAttendees(
  actorUserId: string,
  eventId: string,
  rawQuery: unknown
): Promise<PaginatedEventAttendeesResult> {
  const access = await requireEventCheckInAccess(actorUserId, eventId);

  const parsed = listEventAttendeesQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid attendees query.", parsed.error.flatten());
  }

  const { cursor, limit, search, status, checkedIn } = parsed.data;
  const shouldMaskEmail = access.actorRole === "CHECKIN_STAFF";

  const where: Prisma.RegistrationWhereInput = {
    eventId: access.eventId,
    ...(status ? { status } : {}),
    ...(search && search.length > 0
      ? {
          OR: [
            {
              attendee: {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { email: { contains: search, mode: "insensitive" } },
                ],
              },
            },
            { guestName: { contains: search, mode: "insensitive" } },
            { guestEmail: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(checkedIn === "true"
      ? {
          ticket: {
            is: {
              checkIn: { isNot: null },
            },
          },
        }
      : checkedIn === "false"
        ? {
            OR: [
              { ticket: { is: null } },
              {
                ticket: {
                  is: {
                    checkIn: { is: null },
                  },
                },
              },
            ],
          }
        : {}),
  };

  const rows = await prisma.registration.findMany({
    where,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: [{ registeredAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      status: true,
      registeredAt: true,
      guestName: true,
      guestEmail: true,
      attendee: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      ticket: {
        select: {
          id: true,
          status: true,
          checkIn: {
            select: {
              id: true,
              checkedInAt: true,
              scannerDeviceId: true,
            },
          },
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? page[page.length - 1]!.id : null;

  return {
    items: page.map((row) => {
      const attendeeName = row.attendee?.name ?? row.guestName ?? "Guest";
      const attendeeEmail = row.attendee?.email ?? row.guestEmail ?? "";
      return {
        registrationId: row.id,
        status: row.status,
        registeredAt: row.registeredAt,
        attendee: {
          id: row.attendee?.id ?? row.id,
          name: attendeeName,
          email: shouldMaskEmail ? maskEmail(attendeeEmail) : attendeeEmail,
        },
        ticket: row.ticket
          ? {
              id: row.ticket.id,
              status: row.ticket.status,
            }
          : null,
        checkIn: row.ticket?.checkIn
          ? {
              id: row.ticket.checkIn.id,
              checkedInAt: row.ticket.checkIn.checkedInAt,
              scannerDeviceId: row.ticket.checkIn.scannerDeviceId,
            }
          : null,
      };
    }),
    nextCursor,
  };
}
