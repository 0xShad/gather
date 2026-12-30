import { z } from "zod";

export const MAX_CSV_EXPORT_ROWS = 5000;

export const exportAttendeesBodySchema = z
  .object({
    status: z.enum(["REGISTERED", "CANCELED"]).optional(),
    checkedIn: z.boolean().optional(),
  })
  .strict();

export type ExportAttendeesInput = z.infer<typeof exportAttendeesBodySchema>;
