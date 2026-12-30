import type { AuditLog, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { BadRequestError } from "@/server/modules/organizations/errors";
import { requireOrgMembership } from "@/server/modules/organizations/rbac";

const SENSITIVE_KEY_PATTERN = /token|secret|password|authorization|cookie|email|phone|key/i;

const noNullBytes = (val: string) => !val.includes("\0");

export const listOrganizationAuditLogsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  action: z
    .string()
    .trim()
    .refine(noNullBytes, "Invalid characters in input.")
    .pipe(z.string().max(80, "Action filter must be at most 80 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export type ListOrganizationAuditLogsQuery = z.infer<typeof listOrganizationAuditLogsQuerySchema>;

export interface AuditLogActorDto {
  id: string;
  name: string;
  email: string;
}

export interface AuditLogItemDto {
  id: string;
  organizationId: string | null;
  eventId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  requestId: string | null;
  metadata: Prisma.InputJsonValue | null;
  createdAt: Date;
  actor: AuditLogActorDto | null;
}

export interface PaginatedAuditLogsResult {
  items: AuditLogItemDto[];
  nextCursor: string | null;
}

export interface RecordAuditLogInput {
  organizationId?: string | null;
  eventId?: string | null;
  actorUserId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  requestId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export type AuditLogDbClient = Pick<Prisma.TransactionClient, "auditLog">;

function sanitizeValue(value: unknown, seen: WeakSet<object>): Prisma.InputJsonValue | undefined {
  if (value === null) {
    return null as unknown as Prisma.InputJsonValue;
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }
  if (typeof value !== "object") {
    return undefined;
  }

  if (seen.has(value)) {
    return "[Circular]";
  }
  seen.add(value);

  if (Array.isArray(value)) {
    const sanitizedItems: Prisma.InputJsonValue[] = [];
    for (const item of value) {
      const sanitizedItem = sanitizeValue(item, seen);
      if (sanitizedItem !== undefined) {
        sanitizedItems.push(sanitizedItem);
      }
    }
    return sanitizedItems;
  }

  const output: Record<string, Prisma.InputJsonValue> = {};
  for (const [key, entryValue] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    const sanitizedEntry = sanitizeValue(entryValue, seen);
    if (sanitizedEntry !== undefined) {
      output[key] = sanitizedEntry;
    }
  }
  return output;
}

/**
 * Recursively strips any keys matching sensitive/PII patterns from audit metadata
 * so secrets, tokens, emails, and phone numbers are never persisted in `audit_logs.metadata`.
 */
export function sanitizeAuditMetadata(
  metadata?: Record<string, unknown> | null
): Prisma.InputJsonValue | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }

  const sanitized = sanitizeValue(metadata, new WeakSet<object>());
  if (
    !sanitized ||
    typeof sanitized !== "object" ||
    Array.isArray(sanitized) ||
    Object.keys(sanitized).length === 0
  ) {
    return undefined;
  }

  return sanitized;
}

/**
 * Persists an audit log entry inside the provided Prisma client/transaction or the shared client.
 */
export async function recordAuditLog(
  input: RecordAuditLogInput,
  tx?: AuditLogDbClient
): Promise<AuditLog> {
  const action = input.action.trim();
  if (!action) {
    throw new Error("Audit log action must be a non-empty string.");
  }

  const db = tx ?? prisma;
  const sanitizedMetadata = sanitizeAuditMetadata(input.metadata);

  return db.auditLog.create({
    data: {
      organizationId: input.organizationId ?? null,
      eventId: input.eventId ?? null,
      actorUserId: input.actorUserId ?? null,
      action,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      requestId: input.requestId ?? null,
      ...(sanitizedMetadata !== undefined ? { metadata: sanitizedMetadata } : {}),
    },
  });
}

/**
 * Non-throwing audit log wrapper for non-transactional or secondary paths.
 * Logs a sanitized warning on failure without leaking metadata, secrets, or PII.
 */
export async function safeRecordAuditLog(
  input: RecordAuditLogInput,
  tx?: AuditLogDbClient
): Promise<AuditLog | null> {
  try {
    return await recordAuditLog(input, tx);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.warn("[audit] Failed to record audit log", {
      action: input.action,
      targetType: input.targetType ?? null,
      requestId: input.requestId ?? null,
      error: errorMessage,
    });
    return null;
  }
}

function isRecordNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2025"
  );
}

/**
 * Lists cursor-paginated audit logs for an organization.
 * Requires ACTIVE `OWNER` or `ADMIN` membership in `organizationId`.
 */
export async function listOrganizationAuditLogs(
  actorUserId: string,
  organizationId: string,
  rawQuery?: Partial<ListOrganizationAuditLogsQuery> | Record<string, unknown>
): Promise<PaginatedAuditLogsResult> {
  await requireOrgMembership(actorUserId, organizationId, ["OWNER", "ADMIN"]);

  const parsedQuery = listOrganizationAuditLogsQuerySchema.safeParse(rawQuery ?? {});
  if (!parsedQuery.success) {
    throw new BadRequestError("Invalid audit log query parameters.");
  }

  const { cursor, limit, action } = parsedQuery.data;

  let rows;
  try {
    rows = await prisma.auditLog.findMany({
      where: {
        organizationId,
        ...(action
          ? {
              action: {
                startsWith: action,
              },
            }
          : {}),
      },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        organizationId: true,
        eventId: true,
        action: true,
        targetType: true,
        targetId: true,
        requestId: true,
        metadata: true,
        createdAt: true,
        actorUser: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      throw new BadRequestError("Invalid pagination cursor.");
    }
    throw error;
  }

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? pageRows[pageRows.length - 1]!.id : null;

  return {
    items: pageRows.map((row) => {
      const sanitizedMetadata =
        row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
          ? (sanitizeAuditMetadata(row.metadata as Record<string, unknown>) ?? null)
          : null;

      return {
        id: row.id,
        organizationId: row.organizationId,
        eventId: row.eventId,
        action: row.action,
        targetType: row.targetType,
        targetId: row.targetId,
        requestId: row.requestId,
        metadata: sanitizedMetadata,
        createdAt: row.createdAt,
        actor: row.actorUser
          ? {
              id: row.actorUser.id,
              name: row.actorUser.name,
              email: row.actorUser.email,
            }
          : null,
      };
    }),
    nextCursor,
  };
}
