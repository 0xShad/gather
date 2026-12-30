import { z } from "zod";

export const SLUG_REGEX = /^[a-z0-9-]+$/;

export const eventVisibilitySchema = z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]);
export const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "CANCELED", "COMPLETED"]);

export const uuidParamSchema = z.string().uuid("Invalid identifier format.");

const optionalDateSchema = z.coerce.date().nullable().optional();

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required.")
      .max(200, "Title must be at most 200 characters."),
    slug: z
      .string()
      .trim()
      .min(1, "Slug cannot be empty.")
      .max(100, "Slug must be at most 100 characters.")
      .regex(SLUG_REGEX, "Slug must contain only lowercase letters, numbers, and hyphens.")
      .optional(),
    description: z.string().trim().max(10000, "Description is too long.").default(""),
    venueName: z.string().trim().max(200, "Venue name must be at most 200 characters.").default(""),
    venueAddress: z
      .string()
      .trim()
      .max(500, "Venue address must be at most 500 characters.")
      .nullable()
      .optional(),
    startsAt: z.coerce.date({ invalid_type_error: "Invalid startsAt date." }),
    endsAt: z.coerce.date({ invalid_type_error: "Invalid endsAt date." }),
    registrationOpensAt: optionalDateSchema,
    registrationClosesAt: optionalDateSchema,
    capacity: z
      .number()
      .int("Capacity must be an integer.")
      .positive("Capacity must be greater than 0.")
      .nullable()
      .optional(),
    visibility: eventVisibilitySchema.default("PUBLIC"),
  })
  .superRefine((data, ctx) => {
    if (data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "endsAt must be after startsAt.",
      });
    }

    if (data.registrationOpensAt && data.registrationClosesAt) {
      if (data.registrationClosesAt <= data.registrationOpensAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["registrationClosesAt"],
          message: "registrationClosesAt must be after registrationOpensAt.",
        });
      }
      if (data.registrationClosesAt > data.endsAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["registrationClosesAt"],
          message: "registrationClosesAt must be on or before endsAt.",
        });
      }
    } else if (data.registrationClosesAt && data.registrationClosesAt > data.endsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationClosesAt"],
        message: "registrationClosesAt must be on or before endsAt.",
      });
    }
  });

export const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty.")
      .max(200, "Title must be at most 200 characters.")
      .optional(),
    slug: z
      .string()
      .trim()
      .min(1, "Slug cannot be empty.")
      .max(100, "Slug must be at most 100 characters.")
      .regex(SLUG_REGEX, "Slug must contain only lowercase letters, numbers, and hyphens.")
      .optional(),
    description: z.string().trim().max(10000, "Description is too long.").optional(),
    venueName: z.string().trim().max(200, "Venue name must be at most 200 characters.").optional(),
    venueAddress: z
      .string()
      .trim()
      .max(500, "Venue address must be at most 500 characters.")
      .nullable()
      .optional(),
    startsAt: z.coerce.date({ invalid_type_error: "Invalid startsAt date." }).optional(),
    endsAt: z.coerce.date({ invalid_type_error: "Invalid endsAt date." }).optional(),
    registrationOpensAt: optionalDateSchema,
    registrationClosesAt: optionalDateSchema,
    capacity: z
      .number()
      .int("Capacity must be an integer.")
      .positive("Capacity must be greater than 0.")
      .nullable()
      .optional(),
    visibility: eventVisibilitySchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update.",
  });

export const listOrganizationEventsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: eventStatusSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

export const listPublicEventsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
  upcomingOnly: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListOrganizationEventsQuery = z.infer<typeof listOrganizationEventsQuerySchema>;
export type ListPublicEventsQuery = z.infer<typeof listPublicEventsQuerySchema>;
