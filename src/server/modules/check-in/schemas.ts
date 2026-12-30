import { z } from "zod";

const noNullBytes = (val: string) => !val.includes("\0");
const NULL_BYTE_MSG = "Invalid characters in input.";

const ticketTokenSchema = z
  .string()
  .trim()
  .refine(noNullBytes, NULL_BYTE_MSG)
  .pipe(
    z
      .string()
      .min(16, "Ticket token must be at least 16 characters.")
      .max(256, "Ticket token must be at most 256 characters.")
      .regex(/^[A-Za-z0-9._~-]+$/, "Ticket token contains invalid characters.")
  );

export const eventIdParamSchema = z.string().uuid("Invalid event identifier.");

export const userIdParamSchema = z
  .string()
  .trim()
  .refine(noNullBytes, NULL_BYTE_MSG)
  .pipe(z.string().min(1, "User identifier is required.").max(128, "User identifier is too long."));

export const assignEventStaffSchema = z.object({
  userId: userIdParamSchema,
});

export const verifyTicketSchema = z.object({
  token: ticketTokenSchema,
});

export const checkInTicketSchema = z.object({
  token: ticketTokenSchema,
  scannerDeviceId: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().max(100, "Scanner device ID must be at most 100 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export const listRecentCheckInsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const listEventAttendeesQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z
    .string()
    .trim()
    .refine(noNullBytes, NULL_BYTE_MSG)
    .pipe(z.string().max(120, "Search query must be at most 120 characters."))
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  status: z.enum(["REGISTERED", "WAITLISTED", "CANCELED"]).optional(),
  checkedIn: z.enum(["true", "false"]).optional(),
});

export type AssignEventStaffInput = z.infer<typeof assignEventStaffSchema>;
export type VerifyTicketInput = z.infer<typeof verifyTicketSchema>;
export type CheckInTicketInput = z.infer<typeof checkInTicketSchema>;
export type ListRecentCheckInsQuery = z.infer<typeof listRecentCheckInsQuerySchema>;
export type ListEventAttendeesQuery = z.infer<typeof listEventAttendeesQuerySchema>;
