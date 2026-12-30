import { z } from "zod";

export const uuidParamSchema = z.string().uuid("Invalid identifier format.");

const noNullBytes = (value: string) => !value.includes("\0");

export const GUEST_REFERRAL_SOURCES = [
  "Friend or colleague",
  "Social media",
  "Community or newsletter",
  "Search engine",
  "Event organizer",
  "Other",
] as const;

export const guestRegisterSchema = z.object({
  guestName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be at most 80 characters.")
    .regex(
      /^[A-Za-z\u00C0-\u024F\s'-]+$/,
      "Full name may only contain letters, spaces, hyphens, and apostrophes."
    )
    .refine(noNullBytes, "Full name contains invalid characters."),
  guestEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email must be at most 254 characters.")
    .email("Enter a valid email address.")
    .refine(noNullBytes, "Email contains invalid characters."),
  referralSource: z
    .string()
    .trim()
    .min(2, "Please tell us where you heard about this event.")
    .max(80, "Referral source must be at most 80 characters.")
    .refine(noNullBytes, "Referral source contains invalid characters."),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters.")
    .refine(noNullBytes, "Notes contain invalid characters.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type GuestRegisterInput = z.infer<typeof guestRegisterSchema>;

export const listMyRegistrationsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListMyRegistrationsQuery = z.infer<typeof listMyRegistrationsQuerySchema>;
