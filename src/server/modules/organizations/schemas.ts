import { z } from "zod";
import { errorResponse } from "@/server/shared/http";

const noNullBytes = (val: string) => !val.includes("\0");
const NULL_BYTE_MSG = "Invalid characters in input.";

export const uuidSchema = z.string().uuid("Must be a valid UUID.");

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().min(2, "Name must be at least 2 characters.").max(100)),
  slug: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(
      z
        .string()
        .min(2, "Slug must be at least 2 characters.")
        .max(64, "Slug must be at most 64 characters.")
        .regex(
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
          "Slug must use lowercase letters, numbers, and single hyphens."
        )
    ),
  description: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().max(500, "Description must be at most 500 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export const updateOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().min(2, "Name must be at least 2 characters.").max(100))
      .optional(),
    description: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(500, "Description must be at most 500 characters."))
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional(),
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
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(
      z
        .string()
        .max(254, "Email must be at most 254 characters.")
        .email("Enter a valid email address.")
    ),
  role: z.enum(["ADMIN", "ORGANIZER", "CHECKIN_STAFF"]),
});

export const acceptInvitationSchema = z.object({
  token: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(
      z
        .string()
        .min(16, "Invitation token must be at least 16 characters.")
        .max(256, "Invitation token must be at most 256 characters.")
        .regex(/^[A-Za-z0-9._~-]+$/, "Invitation token contains invalid characters.")
    ),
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
