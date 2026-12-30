import { z } from "zod";

const noNullBytes = (value: string) => !value.includes("\0");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters.")
  .max(80, "Full name must be at most 80 characters.")
  .regex(
    /^[A-Za-z\u00C0-\u024F\s'-]+$/,
    "Full name may only contain letters, spaces, hyphens, and apostrophes."
  )
  .refine(noNullBytes, "Full name contains invalid characters.")
  .refine((val) => !/\s{2,}/.test(val), "Full name cannot contain consecutive spaces.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required.")
  .max(254, "Email must be at most 254 characters.")
  .email("Enter a valid email address.")
  .refine(noNullBytes, "Email contains invalid characters.");

export interface PasswordStrengthChecks {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
}

export function getPasswordStrengthChecks(password: string): PasswordStrengthChecks {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9\s]/.test(password),
  };
}

export const signUpPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.")
  .refine(noNullBytes, "Password contains invalid characters.")
  .refine((val) => /[A-Z]/.test(val), "Password must include at least one uppercase letter.")
  .refine((val) => /[a-z]/.test(val), "Password must include at least one lowercase letter.")
  .refine((val) => /[0-9]/.test(val), "Password must include at least one number.")
  .refine((val) => /[^A-Za-z0-9\s]/.test(val), "Password must include at least one symbol.");

export const signInPasswordSchema = z
  .string()
  .min(1, "Password is required.")
  .max(128, "Password must be at most 128 characters.")
  .refine(noNullBytes, "Password contains invalid characters.");

export const signInSchema = z.object({
  email: emailSchema,
  password: signInPasswordSchema,
});

export const signUpSchema = z.object({
  name: fullNameSchema,
  email: emailSchema,
  password: signUpPasswordSchema,
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
