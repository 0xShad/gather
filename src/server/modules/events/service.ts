import { randomBytes } from "crypto";
import { EventStatus, OrganizationRole, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { invalidatePublicEventCache } from "./cache";
import {
  EventConflictError,
  EventForbiddenError,
  EventNotFoundError,
  EventValidationError,
} from "./errors";
import {
  createEventSchema,
  listOrganizationEventsQuerySchema,
  listPublicEventsQuerySchema,
  updateEventSchema,
  uuidParamSchema,
  type CreateEventInput,
  type ListOrganizationEventsQuery,
  type ListPublicEventsQuery,
  type UpdateEventInput,
} from "./schemas";

const EVENT_MANAGER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN", "ORGANIZER"];

const eventSelect = {
  id: true,
  organizationId: true,
  title: true,
  slug: true,
  description: true,
  venueName: true,
  venueAddress: true,
  coverImageUrl: true,
  startsAt: true,
  endsAt: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  capacity: true,
  status: true,
  visibility: true,
  createdAt: true,
  updatedAt: true,
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: {
          status: "REGISTERED" as const,
        },
      },
    },
  },
} satisfies Prisma.EventSelect;

type EventRecord = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

export interface EventDto {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string | null;
  coverImageUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  capacity: number | null;
  status: EventStatus;
  visibility: EventRecord["visibility"];
  createdAt: Date;
  updatedAt: Date;
  registeredCount: number;
  organization: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
  };
}

export interface PaginatedEventsResult {
  items: EventDto[];
  nextCursor: string | null;
}

function toEventDto(record: EventRecord): EventDto {
  return {
    id: record.id,
    organizationId: record.organizationId,
    title: record.title,
    slug: record.slug,
    description: record.description,
    venueName: record.venueName,
    venueAddress: record.venueAddress,
    coverImageUrl: record.coverImageUrl,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    registrationOpensAt: record.registrationOpensAt,
    registrationClosesAt: record.registrationClosesAt,
    capacity: record.capacity,
    status: record.status,
    visibility: record.visibility,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    registeredCount: record._count.registrations,
    organization: record.organization,
  };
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

export function generateEventSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");

  if (base.length > 0) {
    return base;
  }

  return `event-${randomBytes(4).toString("hex")}`;
}

function validateEventSchedule(schedule: {
  startsAt: Date;
  endsAt: Date;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
}): void {
  if (schedule.endsAt <= schedule.startsAt) {
    throw new EventValidationError("endsAt must be after startsAt.", {
      field: "endsAt",
    });
  }

  if (
    schedule.registrationOpensAt &&
    schedule.registrationClosesAt &&
    schedule.registrationClosesAt <= schedule.registrationOpensAt
  ) {
    throw new EventValidationError("registrationClosesAt must be after registrationOpensAt.", {
      field: "registrationClosesAt",
    });
  }

  if (schedule.registrationClosesAt && schedule.registrationClosesAt > schedule.endsAt) {
    throw new EventValidationError("registrationClosesAt must be on or before endsAt.", {
      field: "registrationClosesAt",
    });
  }
}

async function requireActiveOrgMembership(
  userId: string,
  organizationId: string,
  options?: { allowedRoles?: readonly OrganizationRole[]; notFoundMessage?: string }
) {
  if (!isUuid(organizationId)) {
    throw new EventNotFoundError(options?.notFoundMessage ?? "Organization not found.");
  }

  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId,
      },
    },
    select: {
      role: true,
      status: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new EventNotFoundError(options?.notFoundMessage ?? "Organization not found.");
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(membership.role)) {
    throw new EventForbiddenError(
      "You do not have permission to manage events in this organization."
    );
  }

  return membership;
}

export async function createDraftEvent(
  userId: string,
  organizationId: string,
  rawInput: CreateEventInput | Record<string, unknown>
): Promise<EventDto> {
  await requireActiveOrgMembership(userId, organizationId, {
    allowedRoles: EVENT_MANAGER_ROLES,
    notFoundMessage: "Organization not found.",
  });

  const parsed = createEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new EventValidationError("Invalid event input.", parsed.error.flatten());
  }

  const input = parsed.data;
  const slug = input.slug ?? generateEventSlug(input.title);

  try {
    const created = await prisma.event.create({
      data: {
        organizationId,
        createdById: userId,
        title: input.title,
        slug,
        description: input.description,
        venueName: input.venueName,
        venueAddress: input.venueAddress ?? null,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        registrationOpensAt: input.registrationOpensAt ?? null,
        registrationClosesAt: input.registrationClosesAt ?? null,
        capacity: input.capacity ?? null,
        status: "DRAFT",
        visibility: input.visibility,
      },
      select: eventSelect,
    });

    return toEventDto(created);
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new EventConflictError("An event with this slug already exists in the organization.");
    }
    throw error;
  }
}

export async function listOrganizationEvents(
  userId: string,
  organizationId: string,
  rawQuery?: Partial<ListOrganizationEventsQuery> | Record<string, unknown>
): Promise<PaginatedEventsResult> {
  await requireActiveOrgMembership(userId, organizationId, {
    notFoundMessage: "Organization not found.",
  });

  const parsed = listOrganizationEventsQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new EventValidationError("Invalid query parameters.", parsed.error.flatten());
  }

  const { cursor, limit, status, search } = parsed.data;

  const where: Prisma.EventWhereInput = {
    organizationId,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { slug: { contains: search, mode: "insensitive" } },
            { venueName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await prisma.event.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: eventSelect,
  });

  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(toEventDto);
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

  return { items, nextCursor };
}

export async function getEventById(
  eventId: string,
  viewerUserId?: string | null
): Promise<EventDto> {
  if (!isUuid(eventId)) {
    throw new EventNotFoundError("Event not found.");
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: eventSelect,
  });

  if (!event) {
    throw new EventNotFoundError("Event not found.");
  }

  const isPubliclyViewable =
    (event.visibility === "PUBLIC" || event.visibility === "UNLISTED") &&
    (event.status === "PUBLISHED" || event.status === "COMPLETED");

  if (isPubliclyViewable) {
    return toEventDto(event);
  }

  if (!viewerUserId) {
    throw new EventNotFoundError("Event not found.");
  }

  await requireActiveOrgMembership(viewerUserId, event.organizationId, {
    notFoundMessage: "Event not found.",
  });

  return toEventDto(event);
}

export async function updateEvent(
  userId: string,
  eventId: string,
  rawInput: UpdateEventInput | Record<string, unknown>
): Promise<EventDto> {
  if (!isUuid(eventId)) {
    throw new EventNotFoundError("Event not found.");
  }

  const existing = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      status: true,
      startsAt: true,
      endsAt: true,
      registrationOpensAt: true,
      registrationClosesAt: true,
    },
  });

  if (!existing) {
    throw new EventNotFoundError("Event not found.");
  }

  await requireActiveOrgMembership(userId, existing.organizationId, {
    allowedRoles: EVENT_MANAGER_ROLES,
    notFoundMessage: "Event not found.",
  });

  if (existing.status === "CANCELED" || existing.status === "COMPLETED") {
    throw new EventConflictError("Cannot edit a canceled or completed event.");
  }

  const parsed = updateEventSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new EventValidationError("Invalid event update input.", parsed.error.flatten());
  }

  const input = parsed.data;

  const effectiveStartsAt = input.startsAt ?? existing.startsAt;
  const effectiveEndsAt = input.endsAt ?? existing.endsAt;
  const effectiveRegOpensAt =
    input.registrationOpensAt !== undefined
      ? input.registrationOpensAt
      : existing.registrationOpensAt;
  const effectiveRegClosesAt =
    input.registrationClosesAt !== undefined
      ? input.registrationClosesAt
      : existing.registrationClosesAt;

  validateEventSchedule({
    startsAt: effectiveStartsAt,
    endsAt: effectiveEndsAt,
    registrationOpensAt: effectiveRegOpensAt,
    registrationClosesAt: effectiveRegClosesAt,
  });

  if (input.capacity !== undefined && input.capacity !== null) {
    const registeredCount = await prisma.registration.count({
      where: {
        eventId,
        status: "REGISTERED",
      },
    });

    if (input.capacity < registeredCount) {
      throw new EventConflictError(
        `Capacity cannot be lower than current registered attendees (${registeredCount}).`
      );
    }
  }

  try {
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.venueName !== undefined ? { venueName: input.venueName } : {}),
        ...(input.venueAddress !== undefined ? { venueAddress: input.venueAddress } : {}),
        ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
        ...(input.registrationOpensAt !== undefined
          ? { registrationOpensAt: input.registrationOpensAt }
          : {}),
        ...(input.registrationClosesAt !== undefined
          ? { registrationClosesAt: input.registrationClosesAt }
          : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      },
      select: eventSelect,
    });

    const updatedDto = toEventDto(updated);
    invalidatePublicEventCache(updatedDto.id);
    return updatedDto;
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new EventConflictError("An event with this slug already exists in the organization.");
    }
    throw error;
  }
}

export async function publishEvent(userId: string, eventId: string): Promise<EventDto> {
  if (!isUuid(eventId)) {
    throw new EventNotFoundError("Event not found.");
  }

  const existing = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      status: true,
      title: true,
      description: true,
      venueName: true,
      startsAt: true,
      endsAt: true,
      registrationOpensAt: true,
      registrationClosesAt: true,
    },
  });

  if (!existing) {
    throw new EventNotFoundError("Event not found.");
  }

  await requireActiveOrgMembership(userId, existing.organizationId, {
    allowedRoles: EVENT_MANAGER_ROLES,
    notFoundMessage: "Event not found.",
  });

  if (existing.status !== "DRAFT") {
    throw new EventConflictError("Only draft events can be published.");
  }

  const missingFields: string[] = [];
  if (!existing.title.trim()) missingFields.push("title");
  if (!existing.description.trim()) missingFields.push("description");
  if (!existing.venueName.trim()) missingFields.push("venueName");
  if (!existing.startsAt) missingFields.push("startsAt");
  if (!existing.endsAt) missingFields.push("endsAt");

  if (missingFields.length > 0) {
    throw new EventValidationError(
      `Event is missing required fields for publishing: ${missingFields.join(", ")}.`,
      { missingFields }
    );
  }

  validateEventSchedule({
    startsAt: existing.startsAt,
    endsAt: existing.endsAt,
    registrationOpensAt: existing.registrationOpensAt,
    registrationClosesAt: existing.registrationClosesAt,
  });

  const published = await prisma.event.update({
    where: { id: eventId },
    data: { status: "PUBLISHED" },
    select: eventSelect,
  });

  const publishedDto = toEventDto(published);
  invalidatePublicEventCache(publishedDto.id);
  return publishedDto;
}

export async function cancelEvent(userId: string, eventId: string): Promise<EventDto> {
  if (!isUuid(eventId)) {
    throw new EventNotFoundError("Event not found.");
  }

  const existing = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      status: true,
    },
  });

  if (!existing) {
    throw new EventNotFoundError("Event not found.");
  }

  await requireActiveOrgMembership(userId, existing.organizationId, {
    allowedRoles: EVENT_MANAGER_ROLES,
    notFoundMessage: "Event not found.",
  });

  if (existing.status === "CANCELED" || existing.status === "COMPLETED") {
    throw new EventConflictError("Event is already canceled or completed.");
  }

  const canceled = await prisma.$transaction(async (tx) => {
    const updatedEvent = await tx.event.update({
      where: { id: eventId },
      data: { status: "CANCELED" },
      select: eventSelect,
    });

    await tx.ticket.updateMany({
      where: {
        status: "ACTIVE",
        registration: {
          eventId,
        },
      },
      data: {
        status: "REVOKED",
      },
    });

    return updatedEvent;
  });

  const canceledDto = toEventDto(canceled);
  invalidatePublicEventCache(canceledDto.id);
  return canceledDto;
}

export async function listPublicEvents(
  rawQuery?: Partial<ListPublicEventsQuery> | Record<string, unknown>
): Promise<PaginatedEventsResult> {
  const parsed = listPublicEventsQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new EventValidationError("Invalid query parameters.", parsed.error.flatten());
  }

  const { cursor, limit, search, upcomingOnly } = parsed.data;

  const where: Prisma.EventWhereInput = {
    visibility: "PUBLIC",
    status: "PUBLISHED",
    ...(upcomingOnly ? { startsAt: { gte: new Date() } } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
            { venueName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await prisma.event.findMany({
    where,
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: eventSelect,
  });

  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(toEventDto);
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

  return { items, nextCursor };
}
