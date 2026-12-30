import { EventStatus, OrganizationRole, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { recordAuditLog } from "@/server/modules/audit/service";
import {
  CheckInConflictError,
  CheckInForbiddenError,
  CheckInNotFoundError,
  CheckInValidationError,
} from "./errors";
import { assignEventStaffSchema, eventIdParamSchema, userIdParamSchema } from "./schemas";

const ORG_MANAGER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN", "ORGANIZER"];

export interface EventAccessContext {
  eventId: string;
  organizationId: string;
  eventStatus: EventStatus;
  actorRole: OrganizationRole;
}

export interface EventStaffDto {
  id: string;
  eventId: string;
  userId: string;
  assignedById: string;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
}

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

function parseEventId(eventId: string): string {
  const parsed = eventIdParamSchema.safeParse(eventId);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid event identifier.", parsed.error.flatten());
  }
  return parsed.data;
}

function parseUserId(userId: string): string {
  const parsed = userIdParamSchema.safeParse(userId);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid user identifier.", parsed.error.flatten());
  }
  return parsed.data;
}

/**
 * Verifies that `actorUserId` is an ACTIVE member of the event's organization.
 * Non-members receive `404 NOT_FOUND` to avoid leaking private event existence.
 */
async function requireEventOrgMembership(
  actorUserId: string,
  rawEventId: string
): Promise<EventAccessContext> {
  const eventId = parseEventId(rawEventId);

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      status: true,
    },
  });

  if (!event) {
    throw new CheckInNotFoundError("Event not found.");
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
    throw new CheckInNotFoundError("Event not found.");
  }

  return {
    eventId: event.id,
    organizationId: event.organizationId,
    eventStatus: event.status,
    actorRole: membership.role,
  };
}

/**
 * Authorizes `OWNER`, `ADMIN`, or `ORGANIZER` for event staff management.
 * `CHECKIN_STAFF` receives `403 NOT_AUTHORIZED`; non-members receive `404 NOT_FOUND`.
 */
export async function requireEventStaffManager(
  actorUserId: string,
  eventId: string
): Promise<EventAccessContext> {
  const context = await requireEventOrgMembership(actorUserId, eventId);
  if (!ORG_MANAGER_ROLES.includes(context.actorRole)) {
    throw new CheckInForbiddenError("You do not have permission to manage event staff.");
  }
  return context;
}

/**
 * Authorizes check-in operations (verify, check-in, recent scans, attendee list).
 * - `OWNER`, `ADMIN`, `ORGANIZER`: allowed for any event in their organization.
 * - `CHECKIN_STAFF`: allowed ONLY when explicitly assigned via `event_staff`.
 * - Non-members: `404 NOT_FOUND`.
 */
export async function requireEventCheckInAccess(
  actorUserId: string,
  eventId: string
): Promise<EventAccessContext> {
  const context = await requireEventOrgMembership(actorUserId, eventId);

  if (ORG_MANAGER_ROLES.includes(context.actorRole)) {
    return context;
  }

  const assignment = await prisma.eventStaff.findUnique({
    where: {
      eventId_userId: {
        eventId: context.eventId,
        userId: actorUserId,
      },
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new CheckInForbiddenError("You are not assigned as check-in staff for this event.");
  }

  return context;
}

export async function listEventStaff(
  actorUserId: string,
  eventId: string
): Promise<EventStaffDto[]> {
  const context = await requireEventStaffManager(actorUserId, eventId);

  return prisma.eventStaff.findMany({
    where: { eventId: context.eventId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 100,
    select: {
      id: true,
      eventId: true,
      userId: true,
      assignedById: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
    },
  });
}

export async function assignEventStaff(
  actorUserId: string,
  eventId: string,
  input: unknown,
  requestId?: string
): Promise<EventStaffDto> {
  const context = await requireEventStaffManager(actorUserId, eventId);

  const parsed = assignEventStaffSchema.safeParse(input);
  if (!parsed.success) {
    throw new CheckInValidationError("Invalid staff assignment payload.", parsed.error.flatten());
  }

  const targetUserId = parsed.data.userId;

  const targetMembership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: context.organizationId,
        userId: targetUserId,
      },
    },
    select: {
      status: true,
    },
  });

  if (!targetMembership || targetMembership.status !== "ACTIVE") {
    throw new CheckInValidationError(
      "Target user must be an active member of the event organization."
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.eventStaff.create({
        data: {
          eventId: context.eventId,
          userId: targetUserId,
          assignedById: actorUserId,
        },
        select: {
          id: true,
          eventId: true,
          userId: true,
          assignedById: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      });

      await recordAuditLog(
        {
          organizationId: context.organizationId,
          eventId: context.eventId,
          actorUserId,
          action: "event_staff.assigned",
          targetType: "event_staff",
          targetId: created.id,
          requestId: requestId ?? null,
          metadata: {
            assignedUserId: targetUserId,
          },
        },
        tx
      );

      return created;
    });
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      throw new CheckInConflictError("User is already assigned as staff for this event.");
    }
    throw error;
  }
}

export async function removeEventStaff(
  actorUserId: string,
  eventId: string,
  rawTargetUserId: string,
  requestId?: string
): Promise<{ removed: true; eventId: string; userId: string }> {
  const context = await requireEventStaffManager(actorUserId, eventId);
  const targetUserId = parseUserId(rawTargetUserId);

  const existing = await prisma.eventStaff.findUnique({
    where: {
      eventId_userId: {
        eventId: context.eventId,
        userId: targetUserId,
      },
    },
    select: { id: true },
  });

  if (!existing) {
    throw new CheckInNotFoundError("Staff assignment not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.eventStaff.delete({
      where: {
        eventId_userId: {
          eventId: context.eventId,
          userId: targetUserId,
        },
      },
    });

    await recordAuditLog(
      {
        organizationId: context.organizationId,
        eventId: context.eventId,
        actorUserId,
        action: "event_staff.removed",
        targetType: "event_staff",
        targetId: existing.id,
        requestId: requestId ?? null,
        metadata: {
          removedUserId: targetUserId,
        },
      },
      tx
    );
  });

  return {
    removed: true,
    eventId: context.eventId,
    userId: targetUserId,
  };
}
