import { OrganizationRole } from "@prisma/client";
import {
  DEFAULT_MAX_STORAGE_BYTES,
  StorageValidationError,
  getStorageProvider,
  validateUpload,
} from "@/server/adapters/storage";
import { prisma } from "@/server/db/prisma";
import { safeRecordAuditLog } from "@/server/modules/audit/service";
import { invalidatePublicEventCache } from "./cache";
import { EventForbiddenError, EventNotFoundError, EventValidationError } from "./errors";
import { uuidParamSchema } from "./schemas";

const EVENT_MANAGER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN", "ORGANIZER"];

const IMAGE_MIME_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

type AllowedCoverMimeType = keyof typeof IMAGE_MIME_EXTENSIONS;

export interface UploadEventCoverResult {
  url: string;
  key: string;
}

/**
 * Uploads an event cover image (PNG, JPEG, or WebP, max 5 MB) to the configured
 * storage provider and records an `event.cover_updated` audit log entry.
 * Requires ACTIVE `OWNER`, `ADMIN`, or `ORGANIZER` membership in the event's organization.
 */
export async function uploadEventCoverImage(
  actorUserId: string,
  eventId: string,
  fileBuffer: Buffer | Uint8Array,
  contentType: string,
  requestId?: string
): Promise<UploadEventCoverResult> {
  if (!uuidParamSchema.safeParse(eventId).success) {
    throw new EventNotFoundError("Event not found.");
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
    },
  });

  if (!event) {
    throw new EventNotFoundError("Event not found.");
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
    throw new EventNotFoundError("Event not found.");
  }

  if (!EVENT_MANAGER_ROLES.includes(membership.role)) {
    throw new EventForbiddenError("You do not have permission to update this event.");
  }

  const normalizedMime =
    typeof contentType === "string" ? (contentType.split(";")[0]?.trim().toLowerCase() ?? "") : "";

  if (!(normalizedMime in IMAGE_MIME_EXTENSIONS)) {
    throw new EventValidationError(
      "Unsupported image MIME type. Allowed types: image/png, image/jpeg, image/webp."
    );
  }

  const ext = IMAGE_MIME_EXTENSIONS[normalizedMime as AllowedCoverMimeType];
  const key = `events/${event.id}/cover-${Date.now()}.${ext}`;

  try {
    validateUpload({
      key,
      contentType: normalizedMime,
      body: fileBuffer,
      maxBytes: DEFAULT_MAX_STORAGE_BYTES,
    });
  } catch (error) {
    if (error instanceof StorageValidationError) {
      throw new EventValidationError(error.message);
    }
    throw error;
  }

  const provider = getStorageProvider();
  let uploaded;
  try {
    uploaded = await provider.putObject({
      key,
      contentType: normalizedMime,
      body: fileBuffer,
      maxBytes: DEFAULT_MAX_STORAGE_BYTES,
    });
  } catch (error) {
    if (error instanceof StorageValidationError) {
      throw new EventValidationError(error.message);
    }
    throw error;
  }

  await prisma.event.update({
    where: { id: event.id },
    data: { coverImageUrl: uploaded.url },
  });

  await safeRecordAuditLog({
    organizationId: event.organizationId,
    eventId: event.id,
    actorUserId,
    action: "event.cover_updated",
    targetType: "event",
    targetId: event.id,
    requestId: requestId ?? null,
    metadata: {
      objectPath: uploaded.key,
      coverUrl: uploaded.url,
      contentType: uploaded.contentType,
      size: uploaded.size,
    },
  });

  invalidatePublicEventCache(event.id);

  return {
    url: uploaded.url,
    key: uploaded.key,
  };
}
