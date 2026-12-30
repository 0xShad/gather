import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { getEnv } from "@/server/env";

const KEY_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const TOKEN_BYTES = 32;

export class TicketCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TicketCryptoError";
  }
}

function resolveKeyBuffer(keyHex?: string): Buffer {
  const resolved = keyHex ?? getEnv().TICKET_ENCRYPTION_KEY;
  if (!resolved) {
    throw new TicketCryptoError("TICKET_ENCRYPTION_KEY is not configured.");
  }
  if (!KEY_HEX_PATTERN.test(resolved)) {
    throw new TicketCryptoError(
      "Invalid ticket encryption key: expected a 64-character hex string (32 bytes)."
    );
  }
  return Buffer.from(resolved, "hex");
}

function resolveKeyVersion(keyVersion?: string): string {
  const version = (keyVersion ?? getEnv().TICKET_ENCRYPTION_KEY_VERSION).trim();
  if (!version || version.includes(":")) {
    throw new TicketCryptoError(
      "Invalid ticket encryption key version: must be non-empty and cannot contain ':'."
    );
  }
  return version;
}

/**
 * Generates an opaque, high-entropy QR ticket token (32 CSPRNG bytes, base64url).
 * Contains zero PII and zero predictable identifiers.
 */
export function generateOpaqueTicketToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * Computes the lowercase hex SHA-256 hash of a raw ticket token for indexed DB lookup.
 */
export function hashTicketToken(rawToken: string): string {
  if (typeof rawToken !== "string" || rawToken.length === 0) {
    throw new TicketCryptoError("Ticket token must be a non-empty string.");
  }
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/**
 * Encrypts a raw ticket token with AES-256-GCM using a 12-byte random IV and 16-byte auth tag.
 * Output format: `<version>:<iv_b64url>:<tag_b64url>:<ciphertext_b64url>`.
 */
export function encryptTicketToken(rawToken: string, keyHex?: string, keyVersion?: string): string {
  if (typeof rawToken !== "string" || rawToken.length === 0) {
    throw new TicketCryptoError("Ticket token must be a non-empty string.");
  }

  const key = resolveKeyBuffer(keyHex);
  const version = resolveKeyVersion(keyVersion);
  const iv = randomBytes(IV_BYTES);

  const cipher = createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  const ciphertext = Buffer.concat([cipher.update(rawToken, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    version,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

/**
 * Decrypts a versioned AES-256-GCM ticket token and verifies its authentication tag.
 * Throws TicketCryptoError on malformed input, tampered ciphertext/tag, or wrong key.
 */
export function decryptTicketToken(encryptedToken: string, keyHex?: string): string {
  if (typeof encryptedToken !== "string" || encryptedToken.length === 0) {
    throw new TicketCryptoError("Encrypted ticket token must be a non-empty string.");
  }

  const parts = encryptedToken.split(":");
  if (parts.length !== 4) {
    throw new TicketCryptoError("Malformed encrypted ticket token format.");
  }

  const [version, ivB64, tagB64, ciphertextB64] = parts;
  if (!version || !ivB64 || !tagB64 || !ciphertextB64) {
    throw new TicketCryptoError("Malformed encrypted ticket token: missing segments.");
  }

  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ciphertextB64, "base64url");

  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES || ciphertext.length === 0) {
    throw new TicketCryptoError("Malformed encrypted ticket token: invalid segment lengths.");
  }

  const key = resolveKeyBuffer(keyHex);

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString("utf8");
  } catch {
    throw new TicketCryptoError("Failed to decrypt ticket token: invalid key or tampered payload.");
  }
}
