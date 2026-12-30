import { z } from "zod";

const noNullBytes = (val: string) => !val.includes("\0");

export const PROFILE_NAME_PATTERN = /^[A-Za-z\u00C0-\u024F\s'-]+$/;

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .refine(noNullBytes, "Invalid characters in input.")
    .pipe(
      z
        .string()
        .min(2, "Name must be at least 2 characters.")
        .max(80, "Name must be at most 80 characters.")
        .regex(
          PROFILE_NAME_PATTERN,
          "Name may only contain letters, spaces, hyphens, and apostrophes."
        )
    ),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
