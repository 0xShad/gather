import { EventStatus, OrganizationRole, TicketStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import { decryptTicketToken } from "./crypto";
import {
  TicketAlreadyUsedError,
  TicketForbiddenError,
  TicketNotFoundError,
  TicketRevokedError,
} from "./errors";

const TICKET_MANAGER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN", "ORGANIZER"];
const uuidSchema = z.string().uuid();

export interface OwnerTicketDto {
  id: string;
  registrationId: string;
  status: TicketStatus;
  issuedAt: Date;
  expiresAt: Date | null;
  qrToken: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    venueName: string;
    venueAddress: string | null;
    startsAt: Date;
    endsAt: Date;
    status: EventStatus;
  };
}

export interface RevokeTicketResult {
  ticket: {
    id: string;
    registrationId: string;
    status: TicketStatus;
    issuedAt: Date;
    expiresAt: Date | null;
  };
}

function isUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

/**
 * Fetches ticket display data for the registration owner ONLY.
 * Decrypts `encryptedToken` on demand only while `status === "ACTIVE"`;
 * returns `qrToken: null` when `REVOKED` or `USED`.
 */
export async function getTicketForOwner(
  userId: string,
  registrationId: string
): Promise<OwnerTicketDto> {
  if (!isUuid(registrationId)) {
    throw new TicketNotFoundError("Ticket not found.");
  }

  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      id: true,
      attendeeUserId: true,
      event: {
        select: {
          id: true,
          title: true,
          slug: true,
          venueName: true,
          venueAddress: true,
          startsAt: true,
          endsAt: true,
          status: true,
        },
      },
      ticket: {
        select: {
          id: true,
          registrationId: true,
          encryptedToken: true,
          status: true,
          issuedAt: true,
          expiresAt: true,
        },
      },
    },
  });

  if (
    !registration ||
    !registration.attendeeUserId ||
    registration.attendeeUserId !== userId ||
    !registration.ticket
  ) {
    throw new TicketNotFoundError("Ticket not found.");
  }

  const { ticket } = registration;
  const qrToken = ticket.status === "ACTIVE" ? decryptTicketToken(ticket.encryptedToken) : null;

  return {
    id: ticket.id,
    registrationId: ticket.registrationId,
    status: ticket.status,
    issuedAt: ticket.issuedAt,
    expiresAt: ticket.expiresAt,
    qrToken,
    event: registration.event,
  };
}

/**
 * Revokes an issued ticket. Requires an active OWNER / ADMIN / ORGANIZER
 * membership in the ticket's event organization.
 */
export async function revokeTicket(
  actorUserId: string,
  ticketId: string,
  requestId?: string
): Promise<RevokeTicketResult> {
  if (!isUuid(ticketId)) {
    throw new TicketNotFoundError("Ticket not found.");
  }

  const existing = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      registrationId: true,
      status: true,
      issuedAt: true,
      expiresAt: true,
      registration: {
        select: {
          id: true,
          eventId: true,
          event: {
            select: {
              id: true,
              organizationId: true,
            },
          },
        },
      },
    },
  });

  if (!existing) {
    throw new TicketNotFoundError("Ticket not found.");
  }

  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: existing.registration.event.organizationId,
        userId: actorUserId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new TicketNotFoundError("Ticket not found.");
  }

  if (!TICKET_MANAGER_ROLES.includes(membership.role)) {
    throw new TicketForbiddenError("You do not have permission to revoke tickets.");
  }

  if (existing.status === "USED") {
    throw new TicketAlreadyUsedError();
  }

  if (existing.status === "REVOKED") {
    throw new TicketRevokedError();
  }

  const updated = await prisma.$transaction(async (tx) => {
    const ticketUpdate = await tx.ticket.updateMany({
      where: { id: existing.id, status: "ACTIVE" },
      data: { status: "REVOKED" },
    });

    if (ticketUpdate.count !== 1) {
      const latest = await tx.ticket.findUnique({
        where: { id: existing.id },
        select: { status: true },
      });
      if (latest?.status === "USED") {
        throw new TicketAlreadyUsedError();
      }
      throw new TicketRevokedError();
    }

    const ticket = await tx.ticket.findUniqueOrThrow({
      where: { id: existing.id },
      select: {
        id: true,
        registrationId: true,
        status: true,
        issuedAt: true,
        expiresAt: true,
      },
    });

    await safeRecordAuditLog(
      {
        organizationId: existing.registration.event.organizationId,
        eventId: existing.registration.event.id,
        actorUserId,
        action: "ticket.revoked",
        targetType: "Ticket",
        targetId: ticket.id,
        requestId: requestId ?? null,
        metadata: {
          registrationId: ticket.registrationId,
          previousStatus: existing.status,
          newStatus: ticket.status,
        },
      },
      tx
    );

    return ticket;
  });

  return { ticket: updated };
}
