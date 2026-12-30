import {
  EventStatus,
  EventVisibility,
  OrganizationRole,
  Prisma,
  RegistrationStatus,
  TicketStatus,
} from "@prisma/client";
import { getEmailProvider } from "@/server/adapters/email";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import {
  encryptTicketToken,
  generateOpaqueTicketToken,
  hashTicketToken,
} from "@/server/modules/tickets/crypto";
import {
  AlreadyRegisteredError,
  EventFullError,
  RegistrationConflictError,
  RegistrationNotFoundError,
  RegistrationValidationError,
} from "./errors";
import { guestRegisterSchema, listMyRegistrationsQuerySchema, uuidParamSchema } from "./schemas";

const REGISTRATION_MANAGER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN", "ORGANIZER"];

interface LockedEventRow {
  id: string;
  title: string;
  venueName: string;
  venueAddress: string | null;
  startsAt: Date;
  status: EventStatus;
  visibility: EventVisibility;
  capacity: number | null;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  endsAt: Date;
  organizationId: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface RegisterForEventResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
    registeredAt: Date;
  };
  ticket: {
    id: string;
    status: TicketStatus;
    issuedAt: Date;
  };
}

export interface GuestRegisterResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
    registeredAt: Date;
    guestName: string | null;
    guestEmail: string | null;
  };
  ticket: {
    id: string;
    status: TicketStatus;
    qrToken: string;
    issuedAt: Date;
  };
}

export interface MyRegistrationItemDto {
  id: string;
  eventId: string;
  status: RegistrationStatus;
  registeredAt: Date;
  event: {
    id: string;
    title: string;
    slug: string;
    venueName: string;
    startsAt: Date;
    endsAt: Date;
    status: EventStatus;
    visibility: EventVisibility;
    organization: {
      id: string;
      name: string;
      slug: string;
    };
  };
  ticket: {
    id: string;
    status: TicketStatus;
    issuedAt: Date;
    expiresAt: Date | null;
  } | null;
}

export interface PaginatedMyRegistrationsResult {
  items: MyRegistrationItemDto[];
  nextCursor: string | null;
}

export interface RegistrationDetailsDto {
  id: string;
  eventId: string;
  attendeeUserId: string | null;
  status: RegistrationStatus;
  registeredAt: Date;
  event: {
    id: string;
    organizationId: string;
    title: string;
    slug: string;
    venueName: string;
    startsAt: Date;
    endsAt: Date;
    status: EventStatus;
    visibility: EventVisibility;
    organization: {
      id: string;
      name: string;
      slug: string;
    };
  };
  ticket: {
    id: string;
    status: TicketStatus;
    issuedAt: Date;
    expiresAt: Date | null;
  } | null;
}

function isUuid(value: string): boolean {
  return uuidParamSchema.safeParse(value).success;
}

function isPrismaUniqueViolation(error: unknown): boolean {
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

/**
 * Registers an authenticated user for an event inside a row-locked transaction
 * and issues a single opaque AES-256-GCM encrypted QR ticket.
 */
export async function registerForEvent(
  userId: string,
  eventId: string,
  requestId?: string
): Promise<RegisterForEventResult> {
  if (!isUuid(eventId)) {
    throw new RegistrationNotFoundError("Event not found.");
  }

  let txOutcome: {
    result: RegisterForEventResult;
    eventSummary: {
      title: string;
      venueName: string;
      venueAddress: string | null;
      startsAt: Date;
    };
  };

  try {
    txOutcome = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT
          id,
          title,
          venue_name AS "venueName",
          venue_address AS "venueAddress",
          starts_at AS "startsAt",
          status,
          visibility,
          capacity,
          registration_opens_at AS "registrationOpensAt",
          registration_closes_at AS "registrationClosesAt",
          ends_at AS "endsAt",
          organization_id AS "organizationId"
        FROM events
        WHERE id = ${eventId}::uuid
        FOR UPDATE
      `;

      const event = lockedRows[0];
      if (!event) {
        throw new RegistrationNotFoundError("Event not found.");
      }

      if (event.visibility === "PRIVATE") {
        const membership = await tx.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: event.organizationId,
              userId,
            },
          },
          select: { status: true },
        });
        if (!membership || membership.status !== "ACTIVE") {
          throw new RegistrationNotFoundError("Event not found.");
        }
      }

      if (event.status === "CANCELED" || event.status === "COMPLETED") {
        throw new RegistrationConflictError(
          `Registration is unavailable because the event is ${event.status.toLowerCase()}.`
        );
      }

      if (event.status !== "PUBLISHED") {
        throw new RegistrationNotFoundError("Event not found.");
      }

      const now = new Date();
      if (event.registrationOpensAt && now < event.registrationOpensAt) {
        throw new RegistrationConflictError("Registration has not opened yet.");
      }
      if (event.registrationClosesAt && now > event.registrationClosesAt) {
        throw new RegistrationConflictError("Registration has closed.");
      }
      if (now > event.endsAt) {
        throw new RegistrationConflictError("Registration is closed because the event has ended.");
      }

      const existing = await tx.registration.findUnique({
        where: {
          eventId_attendeeUserId: {
            eventId,
            attendeeUserId: userId,
          },
        },
        select: { id: true, status: true },
      });

      if (existing?.status === "REGISTERED") {
        throw new AlreadyRegisteredError();
      }

      if (event.capacity !== null) {
        const registeredCount = await tx.registration.count({
          where: {
            eventId,
            status: "REGISTERED",
          },
        });
        if (registeredCount >= event.capacity) {
          throw new EventFullError();
        }
      }

      const registration = existing
        ? await tx.registration.update({
            where: { id: existing.id },
            data: {
              status: "REGISTERED",
              registeredAt: now,
            },
            select: {
              id: true,
              eventId: true,
              status: true,
              registeredAt: true,
            },
          })
        : await tx.registration.create({
            data: {
              eventId,
              attendeeUserId: userId,
              status: "REGISTERED",
            },
            select: {
              id: true,
              eventId: true,
              status: true,
              registeredAt: true,
            },
          });

      const rawToken = generateOpaqueTicketToken();
      const tokenHash = hashTicketToken(rawToken);
      const encryptedToken = encryptTicketToken(rawToken);

      const ticket = existing
        ? await tx.ticket.upsert({
            where: { registrationId: registration.id },
            update: {
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
              issuedAt: now,
              expiresAt: null,
            },
            create: {
              registrationId: registration.id,
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
              issuedAt: now,
            },
            select: {
              id: true,
              status: true,
              issuedAt: true,
            },
          })
        : await tx.ticket.create({
            data: {
              registrationId: registration.id,
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
            },
            select: {
              id: true,
              status: true,
              issuedAt: true,
            },
          });

      await safeRecordAuditLog(
        {
          organizationId: event.organizationId,
          eventId: event.id,
          actorUserId: userId,
          action: "registration.created",
          targetType: "Registration",
          targetId: registration.id,
          requestId: requestId ?? null,
          metadata: {
            ticketId: ticket.id,
            status: registration.status,
          },
        },
        tx
      );

      return {
        result: { registration, ticket },
        eventSummary: {
          title: event.title,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          startsAt: event.startsAt,
        },
      };
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new AlreadyRegisteredError();
    }
    throw error;
  }

  try {
    const attendee = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });

    if (attendee?.email) {
      const appUrl = (getEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
      const ticketUrl = `${appUrl}/me/registrations/${txOutcome.result.registration.id}/ticket`;
      const venue = [txOutcome.eventSummary.venueName, txOutcome.eventSummary.venueAddress]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(", ");
      const startsAtIso =
        txOutcome.eventSummary.startsAt instanceof Date
          ? txOutcome.eventSummary.startsAt.toISOString()
          : String(txOutcome.eventSummary.startsAt ?? "");

      const eventTitle = txOutcome.eventSummary.title || "Gather Event";
      const safeTitle = escapeHtml(eventTitle);
      const safeVenue = escapeHtml(venue || "TBA");
      const safeName = escapeHtml(attendee.name || "there");
      const safeStartsAt = escapeHtml(startsAtIso);
      const safeTicketUrl = escapeHtml(ticketUrl);

      await getEmailProvider().send({
        to: attendee.email,
        subject: `Registration confirmed: ${eventTitle}`,
        text: [
          `Hi ${attendee.name || "there"},`,
          "",
          `You're registered for ${eventTitle}.`,
          `Starts: ${startsAtIso}`,
          `Venue: ${venue || "TBA"}`,
          "",
          `View your QR pass: ${ticketUrl}`,
        ].join("\n"),
        html: [
          `<p>Hi ${safeName},</p>`,
          `<p>You're registered for <strong>${safeTitle}</strong>.</p>`,
          `<p><strong>Starts:</strong> ${safeStartsAt}<br /><strong>Venue:</strong> ${safeVenue}</p>`,
          `<p><a href="${safeTicketUrl}">View your QR pass</a></p>`,
        ].join(""),
      });
    }
  } catch {
    // Email delivery is non-blocking; never fail or roll back registration.
  }

  return txOutcome.result;
}

/**
 * Registers an unauthenticated guest for a public or unlisted event inside a
 * row-locked transaction and issues a single opaque AES-256-GCM encrypted QR ticket.
 * Returns the raw `qrToken` once so the client can immediately render a scannable pass.
 */
export async function registerGuestForEvent(
  eventId: string,
  input: unknown,
  requestId?: string
): Promise<GuestRegisterResult> {
  if (!isUuid(eventId)) {
    throw new RegistrationNotFoundError("Event not found.");
  }

  const parsed = guestRegisterSchema.safeParse(input);
  if (!parsed.success) {
    throw new RegistrationValidationError(
      "Invalid guest registration payload.",
      parsed.error.flatten()
    );
  }

  const { guestName, guestEmail, referralSource, notes } = parsed.data;

  let txOutcome: {
    result: GuestRegisterResult;
    eventSummary: {
      title: string;
      venueName: string;
      venueAddress: string | null;
      startsAt: Date;
    };
  };

  try {
    txOutcome = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT
          id,
          title,
          venue_name AS "venueName",
          venue_address AS "venueAddress",
          starts_at AS "startsAt",
          status,
          visibility,
          capacity,
          registration_opens_at AS "registrationOpensAt",
          registration_closes_at AS "registrationClosesAt",
          ends_at AS "endsAt",
          organization_id AS "organizationId"
        FROM events
        WHERE id = ${eventId}::uuid
        FOR UPDATE
      `;

      const event = lockedRows[0];
      if (!event) {
        throw new RegistrationNotFoundError("Event not found.");
      }

      if (event.visibility !== "PUBLIC" && event.visibility !== "UNLISTED") {
        throw new RegistrationNotFoundError("Event not found.");
      }

      if (event.status === "CANCELED" || event.status === "COMPLETED") {
        throw new RegistrationConflictError(
          `Registration is unavailable because the event is ${event.status.toLowerCase()}.`
        );
      }

      if (event.status !== "PUBLISHED") {
        throw new RegistrationNotFoundError("Event not found.");
      }

      const now = new Date();
      if (event.registrationOpensAt && now < event.registrationOpensAt) {
        throw new RegistrationConflictError("Registration has not opened yet.");
      }
      if (event.registrationClosesAt && now > event.registrationClosesAt) {
        throw new RegistrationConflictError("Registration has closed.");
      }
      if (now > event.endsAt) {
        throw new RegistrationConflictError("Registration is closed because the event has ended.");
      }

      const existing = await tx.registration.findUnique({
        where: {
          eventId_guestEmail: {
            eventId,
            guestEmail,
          },
        },
        select: { id: true, status: true },
      });

      if (existing?.status === "REGISTERED") {
        throw new AlreadyRegisteredError("This email is already registered for this event.");
      }

      if (event.capacity !== null) {
        const registeredCount = await tx.registration.count({
          where: {
            eventId,
            status: "REGISTERED",
          },
        });
        if (registeredCount >= event.capacity) {
          throw new EventFullError();
        }
      }

      const registration = existing
        ? await tx.registration.update({
            where: { id: existing.id },
            data: {
              guestName,
              guestEmail,
              referralSource,
              guestNotes: notes ?? null,
              status: "REGISTERED",
              registeredAt: now,
            },
            select: {
              id: true,
              eventId: true,
              status: true,
              registeredAt: true,
              guestName: true,
              guestEmail: true,
            },
          })
        : await tx.registration.create({
            data: {
              eventId,
              attendeeUserId: null,
              guestName,
              guestEmail,
              referralSource,
              guestNotes: notes ?? null,
              status: "REGISTERED",
            },
            select: {
              id: true,
              eventId: true,
              status: true,
              registeredAt: true,
              guestName: true,
              guestEmail: true,
            },
          });

      const rawToken = generateOpaqueTicketToken();
      const tokenHash = hashTicketToken(rawToken);
      const encryptedToken = encryptTicketToken(rawToken);

      const ticket = existing
        ? await tx.ticket.upsert({
            where: { registrationId: registration.id },
            update: {
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
              issuedAt: now,
              expiresAt: null,
            },
            create: {
              registrationId: registration.id,
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
              issuedAt: now,
            },
            select: {
              id: true,
              status: true,
              issuedAt: true,
            },
          })
        : await tx.ticket.create({
            data: {
              registrationId: registration.id,
              tokenHash,
              encryptedToken,
              status: "ACTIVE",
            },
            select: {
              id: true,
              status: true,
              issuedAt: true,
            },
          });

      await safeRecordAuditLog(
        {
          organizationId: event.organizationId,
          eventId: event.id,
          actorUserId: null,
          action: "registration.guest_created",
          targetType: "Registration",
          targetId: registration.id,
          requestId: requestId ?? null,
          metadata: {
            ticketId: ticket.id,
            status: registration.status,
            referralSource,
          },
        },
        tx
      );

      return {
        result: {
          registration,
          ticket: {
            id: ticket.id,
            status: ticket.status,
            qrToken: rawToken,
            issuedAt: ticket.issuedAt,
          },
        },
        eventSummary: {
          title: event.title,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          startsAt: event.startsAt,
        },
      };
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new AlreadyRegisteredError("This email is already registered for this event.");
    }
    throw error;
  }

  try {
    const appUrl = (getEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
    const eventUrl = `${appUrl}/events/${eventId}`;
    const venue = [txOutcome.eventSummary.venueName, txOutcome.eventSummary.venueAddress]
      .filter((part): part is string => Boolean(part && part.trim()))
      .join(", ");
    const startsAtIso =
      txOutcome.eventSummary.startsAt instanceof Date
        ? txOutcome.eventSummary.startsAt.toISOString()
        : String(txOutcome.eventSummary.startsAt ?? "");

    const eventTitle = txOutcome.eventSummary.title || "Gather Event";
    const safeTitle = escapeHtml(eventTitle);
    const safeVenue = escapeHtml(venue || "TBA");
    const safeName = escapeHtml(guestName || "there");
    const safeStartsAt = escapeHtml(startsAtIso);
    const safeEventUrl = escapeHtml(eventUrl);

    await getEmailProvider().send({
      to: guestEmail,
      subject: `Registration confirmed: ${eventTitle}`,
      text: [
        `Hi ${guestName || "there"},`,
        "",
        `You're registered for ${eventTitle}.`,
        `Starts: ${startsAtIso}`,
        `Venue: ${venue || "TBA"}`,
        "",
        `Your QR pass was issued on screen when you registered. Event details: ${eventUrl}`,
      ].join("\n"),
      html: [
        `<p>Hi ${safeName},</p>`,
        `<p>You're registered for <strong>${safeTitle}</strong>.</p>`,
        `<p><strong>Starts:</strong> ${safeStartsAt}<br /><strong>Venue:</strong> ${safeVenue}</p>`,
        `<p>Your QR pass was issued on screen when you registered. <a href="${safeEventUrl}">View event details</a></p>`,
      ].join(""),
    });
  } catch {
    // Email delivery is non-blocking; never fail or roll back registration.
  }

  return txOutcome.result;
}

/**
 * Lists the authenticated user's registrations with cursor pagination.
 * Never returns raw or encrypted ticket tokens.
 */
export async function listMyRegistrations(
  userId: string,
  rawQuery: unknown
): Promise<PaginatedMyRegistrationsResult> {
  const parsed = listMyRegistrationsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new RegistrationValidationError("Invalid query parameters.", parsed.error.flatten());
  }

  const { cursor, limit } = parsed.data;
  const records = await prisma.registration.findMany({
    where: { attendeeUserId: userId },
    orderBy: [{ registeredAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      eventId: true,
      status: true,
      registeredAt: true,
      event: {
        select: {
          id: true,
          title: true,
          slug: true,
          venueName: true,
          startsAt: true,
          endsAt: true,
          status: true,
          visibility: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      ticket: {
        select: {
          id: true,
          status: true,
          issuedAt: true,
          expiresAt: true,
        },
      },
    },
  });

  const hasMore = records.length > limit;
  const pageRecords = hasMore ? records.slice(0, limit) : records;
  const nextCursor = hasMore ? (pageRecords[pageRecords.length - 1]?.id ?? null) : null;

  return {
    items: pageRecords,
    nextCursor,
  };
}

/**
 * Returns registration details for the attendee owner or an active
 * OWNER / ADMIN / ORGANIZER of the event's organization.
 */
export async function getRegistrationById(
  userId: string,
  registrationId: string
): Promise<RegistrationDetailsDto> {
  if (!isUuid(registrationId)) {
    throw new RegistrationNotFoundError("Registration not found.");
  }

  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      id: true,
      eventId: true,
      attendeeUserId: true,
      status: true,
      registeredAt: true,
      event: {
        select: {
          id: true,
          organizationId: true,
          title: true,
          slug: true,
          venueName: true,
          startsAt: true,
          endsAt: true,
          status: true,
          visibility: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      ticket: {
        select: {
          id: true,
          status: true,
          issuedAt: true,
          expiresAt: true,
        },
      },
    },
  });

  if (!registration) {
    throw new RegistrationNotFoundError("Registration not found.");
  }

  if (!registration.attendeeUserId || registration.attendeeUserId !== userId) {
    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: registration.event.organizationId,
          userId,
        },
      },
      select: { role: true, status: true },
    });

    const isOrgManager =
      membership !== null &&
      membership.status === "ACTIVE" &&
      REGISTRATION_MANAGER_ROLES.includes(membership.role);

    if (!isOrgManager) {
      throw new RegistrationNotFoundError("Registration not found.");
    }
  }

  return registration;
}

export interface CancelRegistrationResult {
  registration: {
    id: string;
    eventId: string;
    status: RegistrationStatus;
  };
  ticket: {
    id: string;
    status: TicketStatus;
  } | null;
}

/**
 * Cancels an attendee's own registration inside a transaction and revokes
 * any associated active ticket. Rejects registrations that are already
 * canceled or already checked in.
 */
export async function cancelRegistration(
  userId: string,
  registrationId: string,
  requestId?: string
): Promise<CancelRegistrationResult> {
  if (!isUuid(registrationId)) {
    throw new RegistrationNotFoundError("Registration not found.");
  }

  return prisma.$transaction(async (tx) => {
    const registration = await tx.registration.findUnique({
      where: { id: registrationId },
      select: {
        id: true,
        eventId: true,
        attendeeUserId: true,
        status: true,
        event: {
          select: {
            id: true,
            organizationId: true,
          },
        },
        ticket: {
          select: {
            id: true,
            status: true,
            checkIn: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (!registration || !registration.attendeeUserId || registration.attendeeUserId !== userId) {
      throw new RegistrationNotFoundError("Registration not found.");
    }

    if (registration.status === "CANCELED") {
      throw new RegistrationConflictError("Registration is already canceled.");
    }

    if (registration.ticket?.status === "USED" || registration.ticket?.checkIn) {
      throw new RegistrationConflictError(
        "Cannot cancel a registration that has already been checked in."
      );
    }

    const regUpdate = await tx.registration.updateMany({
      where: { id: registration.id, status: "REGISTERED" },
      data: { status: "CANCELED" },
    });

    if (regUpdate.count !== 1) {
      throw new RegistrationConflictError("Registration is already canceled.");
    }

    const updatedRegistration = {
      id: registration.id,
      eventId: registration.eventId,
      status: "CANCELED" as RegistrationStatus,
    };

    let updatedTicket: { id: string; status: TicketStatus } | null = null;
    if (registration.ticket) {
      if (registration.ticket.status === "ACTIVE") {
        const ticketUpdate = await tx.ticket.updateMany({
          where: { id: registration.ticket.id, status: "ACTIVE" },
          data: { status: "REVOKED" },
        });
        if (ticketUpdate.count !== 1) {
          const latestTicket = await tx.ticket.findUnique({
            where: { id: registration.ticket.id },
            select: { status: true },
          });
          if (latestTicket?.status === "USED") {
            throw new RegistrationConflictError(
              "Cannot cancel a registration that has already been checked in."
            );
          }
        }
        updatedTicket = {
          id: registration.ticket.id,
          status: "REVOKED",
        };
      } else {
        updatedTicket = {
          id: registration.ticket.id,
          status: registration.ticket.status,
        };
      }
    }

    await safeRecordAuditLog(
      {
        organizationId: registration.event.organizationId,
        eventId: registration.event.id,
        actorUserId: userId,
        action: "registration.canceled",
        targetType: "Registration",
        targetId: registration.id,
        requestId: requestId ?? null,
        metadata: {
          ticketId: updatedTicket?.id ?? null,
          status: updatedRegistration.status,
        },
      },
      tx
    );

    return {
      registration: updatedRegistration,
      ticket: updatedTicket,
    };
  });
}
