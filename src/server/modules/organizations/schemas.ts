import { z } from "zod";
import { errorResponse } from "@/server/shared/http";

export const uuidSchema = z.string().uuid("Must be a valid UUID.");

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters.")
    .max(60)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must use lowercase letters, numbers, and single hyphens."
    ),
  description: z.string().trim().max(500).optional(),
});

export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: "At least one field (name or description) must be provided.",
  });

export const paginationQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const listMembersQuerySchema = paginationQuerySchema;

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["ADMIN", "ORGANIZER", "CHECKIN_STAFF"]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(1, "Invitation token is required.").max(512),
});

export const updateMemberSchema = z
  .object({
    role: z.enum(["OWNER", "ADMIN", "ORGANIZER", "CHECKIN_STAFF"]).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  })
  .refine((data) => data.role !== undefined || data.status !== undefined, {
    message: "At least one field (role or status) must be provided.",
  });

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<{ ok: true; data: T } | { ok: false; response: ReturnType<typeof errorResponse> }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: errorResponse("BAD_REQUEST", "Invalid JSON request body.", {
        status: 400,
        request,
      }),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: errorResponse("VALIDATION_ERROR", "Request validation failed.", {
        status: 400,
        request,
        details: parsed.error.flatten(),
      }),
    };
  }

  return { ok: true, data: parsed.data };
}
