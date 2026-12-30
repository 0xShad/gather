import { z } from "zod";

const noNullBytes = (val: string) => !val.includes("\0");
const NULL_BYTE_MSG = "Invalid characters in input.";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const eventVisibilitySchema = z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]);
export const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "CANCELED", "COMPLETED"]);

export const uuidParamSchema = z.string().uuid("Invalid identifier format.");

const optionalDateSchema = z.coerce.date().nullable().optional();

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(
        z
          .string()
          .min(3, "Title must be at least 3 characters.")
          .max(160, "Title must be at most 160 characters.")
      ),
    slug: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(
        z
          .string()
          .min(2, "Slug must be at least 2 characters.")
          .max(80, "Slug must be at most 80 characters.")
          .regex(SLUG_REGEX, "Slug must use lowercase letters, numbers, and single hyphens.")
      )
      .optional(),
    description: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(5000, "Description must be at most 5000 characters."))
      .default(""),
    venueName: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(160, "Venue name must be at most 160 characters."))
      .default(""),
    venueAddress: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(300, "Venue address must be at most 300 characters."))
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional(),
    startsAt: z.coerce.date({ invalid_type_error: "Invalid startsAt date." }),
    endsAt: z.coerce.date({ invalid_type_error: "Invalid endsAt date." }),
    registrationOpensAt: optionalDateSchema,
    registrationClosesAt: optionalDateSchema,
    capacity: z
      .number()
      .int("Capacity must be an integer.")
      .min(1, "Capacity must be greater than 0.")
      .max(100_000, "Capacity must be at most 100,000.")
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
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(
        z
          .string()
          .min(3, "Title must be at least 3 characters.")
          .max(160, "Title must be at most 160 characters.")
      )
      .optional(),
    slug: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(
        z
          .string()
          .min(2, "Slug must be at least 2 characters.")
          .max(80, "Slug must be at most 80 characters.")
          .regex(SLUG_REGEX, "Slug must use lowercase letters, numbers, and single hyphens.")
      )
      .optional(),
    description: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(5000, "Description must be at most 5000 characters."))
      .optional(),
    venueName: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(160, "Venue name must be at most 160 characters."))
      .optional(),
    venueAddress: z
      .string()
      .trim()
      .refine(noNullBytes, NULL_BYTE_MSG)
      .pipe(z.string().max(300, "Venue address must be at most 300 characters."))
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional(),
    startsAt: z.coerce.date({ invalid_type_error: "Invalid startsAt date." }).optional(),
    endsAt: z.coerce.date({ invalid_type_error: "Invalid endsAt date." }).optional(),
    registrationOpensAt: optionalDateSchema,
    registrationClosesAt: optionalDateSchema,
    capacity: z
      .number()
      .int("Capacity must be an integer.")
      .min(1, "Capacity must be greater than 0.")
      .max(100_000, "Capacity must be at most 100,000.")
      .nullable()
      .optional(),
    visibility: eventVisibilitySchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update.",
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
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
    }
    if (data.registrationClosesAt && data.endsAt && data.registrationClosesAt > data.endsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationClosesAt"],
        message: "registrationClosesAt must be on or before endsAt.",
      });
    }
  });

export const listOrganizationEventsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: eventStatusSchema.optional(),
  search: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().max(120, "Search query must be at most 120 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export const listPublicEventsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().max(120, "Search query must be at most 120 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  upcomingOnly: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListOrganizationEventsQuery = z.infer<typeof listOrganizationEventsQuerySchema>;
export type ListPublicEventsQuery = z.infer<typeof listPublicEventsQuerySchema>;
