import { z } from "zod";

export const eventIdParamSchema = z.string().uuid("Invalid event identifier.");

export const userIdParamSchema = z
  .string()
  .trim()
  .min(1, "User identifier is required.")
  .max(128, "User identifier is too long.");

export const assignEventStaffSchema = z.object({
  userId: userIdParamSchema,
});

export const verifyTicketSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Ticket token is required.")
    .max(512, "Ticket token is too long."),
});

export const checkInTicketSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Ticket token is required.")
    .max(512, "Ticket token is too long."),
  scannerDeviceId: z
    .string()
    .trim()
    .min(1, "Scanner device ID cannot be empty.")
    .max(128, "Scanner device ID is too long.")
    .optional(),
});

export const listRecentCheckInsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const listEventAttendeesQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200, "Search query is too long.").optional(),
  status: z.enum(["REGISTERED", "WAITLISTED", "CANCELED"]).optional(),
  checkedIn: z.enum(["true", "false"]).optional(),
});

export type AssignEventStaffInput = z.infer<typeof assignEventStaffSchema>;
export type VerifyTicketInput = z.infer<typeof verifyTicketSchema>;
export type CheckInTicketInput = z.infer<typeof checkInTicketSchema>;
export type ListRecentCheckInsQuery = z.infer<typeof listRecentCheckInsQuerySchema>;
export type ListEventAttendeesQuery = z.infer<typeof listEventAttendeesQuerySchema>;
