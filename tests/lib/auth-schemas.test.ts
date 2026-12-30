import { describe, expect, it } from "vitest";
import {
  emailSchema,
  fullNameSchema,
  getPasswordStrengthChecks,
  signInPasswordSchema,
  signInSchema,
  signUpPasswordSchema,
  signUpSchema,
} from "@/lib/auth-schemas";

describe("auth-schemas", () => {
  describe("fullNameSchema", () => {
    it("accepts valid names including accents, hyphens, and apostrophes", () => {
      expect(fullNameSchema.parse("  Ada Lovelace  ")).toBe("Ada Lovelace");
      expect(fullNameSchema.parse("Jean-Luc Picard")).toBe("Jean-Luc Picard");
      expect(fullNameSchema.parse("O'Connor")).toBe("O'Connor");
      expect(fullNameSchema.parse("José García")).toBe("José García");
    });

    it("rejects too short, too long, digits, symbols, consecutive spaces, and null bytes", () => {
      expect(fullNameSchema.safeParse("A").success).toBe(false);
      expect(fullNameSchema.safeParse("   ").success).toBe(false);
      expect(fullNameSchema.safeParse("A".repeat(81)).success).toBe(false);
      expect(fullNameSchema.safeParse("Ada 123").success).toBe(false);
      expect(fullNameSchema.safeParse("Ada @Lovelace").success).toBe(false);
      expect(fullNameSchema.safeParse("Ada  Lovelace").success).toBe(false);
      expect(fullNameSchema.safeParse("Ada\0Lovelace").success).toBe(false);
    });
  });

  describe("emailSchema", () => {
    it("trims, lowercases, and validates emails", () => {
      expect(emailSchema.parse("  ADA@Example.ORG ")).toBe("ada@example.org");
    });

    it("rejects invalid emails, over-long emails, and null bytes", () => {
      expect(emailSchema.safeParse("").success).toBe(false);
      expect(emailSchema.safeParse("not-an-email").success).toBe(false);
      expect(emailSchema.safeParse(`a@${"b".repeat(250)}.com`).success).toBe(false);
      expect(emailSchema.safeParse("ada\0@example.org").success).toBe(false);
    });
  });

  describe("getPasswordStrengthChecks", () => {
    it("evaluates all five password rules accurately", () => {
      expect(getPasswordStrengthChecks("")).toEqual({
        minLength: false,
        hasUpper: false,
        hasLower: false,
        hasNumber: false,
        hasSymbol: false,
      });

      expect(getPasswordStrengthChecks("Ab1!")).toEqual({
        minLength: false,
        hasUpper: true,
        hasLower: true,
        hasNumber: true,
        hasSymbol: true,
      });

      expect(getPasswordStrengthChecks("StrongPass1!")).toEqual({
        minLength: true,
        hasUpper: true,
        hasLower: true,
        hasNumber: true,
        hasSymbol: true,
      });
    });
  });

  describe("signUpPasswordSchema", () => {
    it("accepts strong passwords", () => {
      expect(signUpPasswordSchema.safeParse("Gather2026!").success).toBe(true);
    });

    it("rejects passwords missing length, upper, lower, number, symbol, or with null bytes", () => {
      expect(signUpPasswordSchema.safeParse("Ab1!").success).toBe(false);
      expect(signUpPasswordSchema.safeParse("lowercase1!").success).toBe(false);
      expect(signUpPasswordSchema.safeParse("UPPERCASE1!").success).toBe(false);
      expect(signUpPasswordSchema.safeParse("NoNumbers!").success).toBe(false);
      expect(signUpPasswordSchema.safeParse("NoSymbols1").success).toBe(false);
      expect(signUpPasswordSchema.safeParse("Strong1!\0").success).toBe(false);
      expect(signUpPasswordSchema.safeParse(`${"A".repeat(126)}a1!`).success).toBe(false);
    });
  });

  describe("signInPasswordSchema", () => {
    it("accepts any non-empty password up to 128 chars without null bytes", () => {
      expect(signInPasswordSchema.safeParse("legacy").success).toBe(true);
      expect(signInPasswordSchema.safeParse("").success).toBe(false);
      expect(signInPasswordSchema.safeParse("a".repeat(129)).success).toBe(false);
      expect(signInPasswordSchema.safeParse("pass\0").success).toBe(false);
    });
  });

  describe("signInSchema and signUpSchema", () => {
    it("validates sign-in payloads", () => {
      const parsed = signInSchema.parse({
        email: "  User@Gather.App ",
        password: "any-password",
      });
      expect(parsed).toEqual({
        email: "user@gather.app",
        password: "any-password",
      });
    });

    it("validates sign-up payloads", () => {
      const parsed = signUpSchema.parse({
        name: "  Ada Lovelace ",
        email: "  ADA@Gather.App ",
        password: "Gather2026!",
      });
      expect(parsed).toEqual({
        name: "Ada Lovelace",
        email: "ada@gather.app",
        password: "Gather2026!",
      });
    });
  });
});
