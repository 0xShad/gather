import { z } from "zod";

export const uuidParamSchema = z.string().uuid("Invalid identifier format.");

export const listMyRegistrationsQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor.").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListMyRegistrationsQuery = z.infer<typeof listMyRegistrationsQuerySchema>;
