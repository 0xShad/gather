/**
 * Shared client-side input validation helpers and length bounds.
 * Pure TypeScript (no server imports, no Zod dependency) so it can be
 * safely used in React client components and forms.
 *
 * Bounds here mirror the server-side Zod schemas in `src/server/modules/**`.
 */

export const INPUT_LIMITS = {
  auth: {
    nameMin: 2,
    nameMax: 100,
    emailMax: 254,
    passwordMin: 8,
    passwordMax: 128,
  },
  org: {
    nameMin: 2,
    nameMax: 100,
    slugMin: 2,
    slugMax: 64,
    descriptionMax: 500,
  },
  event: {
    titleMin: 3,
    titleMax: 160,
    slugMin: 2,
    slugMax: 80,
    descriptionMax: 5000,
    venueNameMax: 160,
    venueAddressMax: 300,
    capacityMin: 1,
    capacityMax: 100_000,
  },
  invitation: {
    emailMax: 254,
    tokenMin: 16,
    tokenMax: 256,
  },
  scanner: {
    tokenMin: 16,
    tokenMax: 256,
    deviceIdMax: 100,
  },
  search: {
    queryMax: 120,
  },
} as const;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TOKEN_PATTERN = /^[A-Za-z0-9._~-]+$/;

export type ValidationResult = string | null;

function hasNullByte(value: string): boolean {
  return value.includes("\0");
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function validateName(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Name contains invalid characters.";
  }
  const trimmed = value.trim();
  if (trimmed.length < INPUT_LIMITS.auth.nameMin) {
    return `Name must be at least ${INPUT_LIMITS.auth.nameMin} characters.`;
  }
  if (trimmed.length > INPUT_LIMITS.auth.nameMax) {
    return `Name must be at most ${INPUT_LIMITS.auth.nameMax} characters.`;
  }
  return null;
}

export function validateEmail(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Email contains invalid characters.";
  }
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    return "Email is required.";
  }
  if (trimmed.length > INPUT_LIMITS.auth.emailMax) {
    return `Email must be at most ${INPUT_LIMITS.auth.emailMax} characters.`;
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validatePassword(value: string, mode: "login" | "signup"): ValidationResult {
  if (hasNullByte(value)) {
    return "Password contains invalid characters.";
  }
  if (mode === "login") {
    if (value.length === 0) {
      return "Password is required.";
    }
    if (value.length > INPUT_LIMITS.auth.passwordMax) {
      return `Password must be at most ${INPUT_LIMITS.auth.passwordMax} characters.`;
    }
    return null;
  }

  if (value.length < INPUT_LIMITS.auth.passwordMin) {
    return `Password must be at least ${INPUT_LIMITS.auth.passwordMin} characters.`;
  }
  if (value.length > INPUT_LIMITS.auth.passwordMax) {
    return `Password must be at most ${INPUT_LIMITS.auth.passwordMax} characters.`;
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export function validateOrgName(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Organization name contains invalid characters.";
  }
  const trimmed = value.trim();
  if (trimmed.length < INPUT_LIMITS.org.nameMin) {
    return `Organization name must be at least ${INPUT_LIMITS.org.nameMin} characters.`;
  }
  if (trimmed.length > INPUT_LIMITS.org.nameMax) {
    return `Organization name must be at most ${INPUT_LIMITS.org.nameMax} characters.`;
  }
  return null;
}

export function validateOrgSlug(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Slug contains invalid characters.";
  }
  const trimmed = value.trim();
  if (trimmed.length < INPUT_LIMITS.org.slugMin) {
    return `Slug must be at least ${INPUT_LIMITS.org.slugMin} characters.`;
  }
  if (trimmed.length > INPUT_LIMITS.org.slugMax) {
    return `Slug must be at most ${INPUT_LIMITS.org.slugMax} characters.`;
  }
  if (!SLUG_PATTERN.test(trimmed)) {
    return "Slug must use lowercase letters, numbers, and single hyphens.";
  }
  return null;
}

export function validateOrgDescription(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Description contains invalid characters.";
  }
  const trimmed = value.trim();
  if (trimmed.length > INPUT_LIMITS.org.descriptionMax) {
    return `Description must be at most ${INPUT_LIMITS.org.descriptionMax} characters.`;
  }
  return null;
}

export function validateInviteEmail(value: string): ValidationResult {
  return validateEmail(value);
}

export function validateTicketToken(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Ticket token contains invalid characters.";
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return "Ticket token is required.";
  }
  if (/\s/.test(trimmed)) {
    return "Ticket token must not contain whitespace.";
  }
  if (trimmed.length < INPUT_LIMITS.scanner.tokenMin) {
    return `Ticket token must be at least ${INPUT_LIMITS.scanner.tokenMin} characters.`;
  }
  if (trimmed.length > INPUT_LIMITS.scanner.tokenMax) {
    return `Ticket token must be at most ${INPUT_LIMITS.scanner.tokenMax} characters.`;
  }
  if (!TOKEN_PATTERN.test(trimmed)) {
    return "Ticket token contains unsupported characters.";
  }
  return null;
}

export function validateSearchQuery(value: string): ValidationResult {
  if (hasNullByte(value)) {
    return "Search query contains invalid characters.";
  }
  const trimmed = value.trim();
  if (trimmed.length > INPUT_LIMITS.search.queryMax) {
    return `Search query must be at most ${INPUT_LIMITS.search.queryMax} characters.`;
  }
  return null;
}

export interface EventFormInput {
  title: string;
  slug?: string;
  description?: string;
  venueName?: string;
  venueAddress?: string | null;
  startsAt: string | Date;
  endsAt: string | Date;
  registrationOpensAt?: string | Date | null;
  registrationClosesAt?: string | Date | null;
  capacity?: number | string | null;
  visibility?: string;
}

export interface EventFormValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const ALLOWED_VISIBILITIES = new Set(["PUBLIC", "UNLISTED", "PRIVATE"]);

function parseDateValue(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function validateEventForm(input: EventFormInput): EventFormValidationResult {
  const errors: Record<string, string> = {};

  if (hasNullByte(input.title)) {
    errors.title = "Title contains invalid characters.";
  } else {
    const title = input.title.trim();
    if (title.length < INPUT_LIMITS.event.titleMin) {
      errors.title = `Title must be at least ${INPUT_LIMITS.event.titleMin} characters.`;
    } else if (title.length > INPUT_LIMITS.event.titleMax) {
      errors.title = `Title must be at most ${INPUT_LIMITS.event.titleMax} characters.`;
    }
  }

  if (input.slug !== undefined && input.slug.trim() !== "") {
    if (hasNullByte(input.slug)) {
      errors.slug = "Slug contains invalid characters.";
    } else {
      const slug = input.slug.trim();
      if (slug.length < INPUT_LIMITS.event.slugMin) {
        errors.slug = `Slug must be at least ${INPUT_LIMITS.event.slugMin} characters.`;
      } else if (slug.length > INPUT_LIMITS.event.slugMax) {
        errors.slug = `Slug must be at most ${INPUT_LIMITS.event.slugMax} characters.`;
      } else if (!SLUG_PATTERN.test(slug)) {
        errors.slug = "Slug must use lowercase letters, numbers, and single hyphens.";
      }
    }
  }

  if (input.description !== undefined) {
    if (hasNullByte(input.description)) {
      errors.description = "Description contains invalid characters.";
    } else if (input.description.trim().length > INPUT_LIMITS.event.descriptionMax) {
      errors.description = `Description must be at most ${INPUT_LIMITS.event.descriptionMax} characters.`;
    }
  }

  if (input.venueName !== undefined) {
    if (hasNullByte(input.venueName)) {
      errors.venueName = "Venue name contains invalid characters.";
    } else if (input.venueName.trim().length > INPUT_LIMITS.event.venueNameMax) {
      errors.venueName = `Venue name must be at most ${INPUT_LIMITS.event.venueNameMax} characters.`;
    }
  }

  if (input.venueAddress !== undefined && input.venueAddress !== null) {
    if (hasNullByte(input.venueAddress)) {
      errors.venueAddress = "Venue address contains invalid characters.";
    } else if (input.venueAddress.trim().length > INPUT_LIMITS.event.venueAddressMax) {
      errors.venueAddress = `Venue address must be at most ${INPUT_LIMITS.event.venueAddressMax} characters.`;
    }
  }

  const startsAt = parseDateValue(input.startsAt);
  const endsAt = parseDateValue(input.endsAt);

  if (!startsAt) {
    errors.startsAt = "Valid start date and time is required.";
  }
  if (!endsAt) {
    errors.endsAt = "Valid end date and time is required.";
  }
  if (startsAt && endsAt && endsAt <= startsAt) {
    errors.endsAt = "End time must be after start time.";
  }

  const regOpens = parseDateValue(input.registrationOpensAt);
  const regCloses = parseDateValue(input.registrationClosesAt);

  if (
    input.registrationOpensAt !== undefined &&
    input.registrationOpensAt !== null &&
    input.registrationOpensAt !== "" &&
    !regOpens
  ) {
    errors.registrationOpensAt = "Invalid registration open date.";
  }
  if (
    input.registrationClosesAt !== undefined &&
    input.registrationClosesAt !== null &&
    input.registrationClosesAt !== "" &&
    !regCloses
  ) {
    errors.registrationClosesAt = "Invalid registration close date.";
  }

  if (regOpens && regCloses && regCloses <= regOpens) {
    errors.registrationClosesAt = "Registration close must be after registration open.";
  }
  if (regCloses && endsAt && regCloses > endsAt) {
    errors.registrationClosesAt = "Registration close must be on or before event end time.";
  }

  if (input.capacity !== undefined && input.capacity !== null && input.capacity !== "") {
    const capNum =
      typeof input.capacity === "number" ? input.capacity : Number(String(input.capacity).trim());
    if (!Number.isInteger(capNum) || capNum < INPUT_LIMITS.event.capacityMin) {
      errors.capacity = `Capacity must be an integer of at least ${INPUT_LIMITS.event.capacityMin}.`;
    } else if (capNum > INPUT_LIMITS.event.capacityMax) {
      errors.capacity = `Capacity must be at most ${INPUT_LIMITS.event.capacityMax}.`;
    }
  }

  if (input.visibility !== undefined && !ALLOWED_VISIBILITIES.has(input.visibility)) {
    errors.visibility = "Invalid visibility option.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
