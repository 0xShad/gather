import { createHash } from "crypto";
import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "@/server/env";
import {
  TicketCryptoError,
  decryptTicketToken,
  encryptTicketToken,
  generateOpaqueTicketToken,
  hashTicketToken,
} from "@/server/modules/tickets/crypto";

const TEST_KEY_HEX = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const OTHER_KEY_HEX = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

describe("ticket crypto", () => {
  const originalKey = process.env.TICKET_ENCRYPTION_KEY;
  const originalVersion = process.env.TICKET_ENCRYPTION_KEY_VERSION;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.TICKET_ENCRYPTION_KEY;
    } else {
      process.env.TICKET_ENCRYPTION_KEY = originalKey;
    }
    if (originalVersion === undefined) {
      delete process.env.TICKET_ENCRYPTION_KEY_VERSION;
    } else {
      process.env.TICKET_ENCRYPTION_KEY_VERSION = originalVersion;
    }
    resetEnvCacheForTests();
  });

  it("generates unique, high-entropy 32-byte base64url opaque tokens", () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const token = generateOpaqueTicketToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(token, "base64url").length).toBe(32);
      tokens.add(token);
    }
    expect(tokens.size).toBe(50);
  });

  it("computes deterministic lowercase hex SHA-256 hashes", () => {
    const token = "opaque-sample-token-123";
    const expected = createHash("sha256").update(token, "utf8").digest("hex");

    expect(hashTicketToken(token)).toBe(expected);
    expect(hashTicketToken(token)).toBe(hashTicketToken(token));
    expect(hashTicketToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(() => hashTicketToken("")).toThrow(TicketCryptoError);
  });

  it("encrypts and decrypts with AES-256-GCM and key-version prefixing", () => {
    const rawToken = generateOpaqueTicketToken();
    const encryptedA = encryptTicketToken(rawToken, TEST_KEY_HEX, "v2");
    const encryptedB = encryptTicketToken(rawToken, TEST_KEY_HEX, "v2");

    // Distinct random IVs produce distinct ciphertexts for the same token
    expect(encryptedA).not.toBe(encryptedB);

    const parts = encryptedA.split(":");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("v2");
    expect(Buffer.from(parts[1]!, "base64url").length).toBe(12);
    expect(Buffer.from(parts[2]!, "base64url").length).toBe(16);

    expect(decryptTicketToken(encryptedA, TEST_KEY_HEX)).toBe(rawToken);
    expect(decryptTicketToken(encryptedB, TEST_KEY_HEX)).toBe(rawToken);
  });

  it("falls back to env TICKET_ENCRYPTION_KEY and TICKET_ENCRYPTION_KEY_VERSION", () => {
    process.env.TICKET_ENCRYPTION_KEY = TEST_KEY_HEX;
    process.env.TICKET_ENCRYPTION_KEY_VERSION = "v3";
    resetEnvCacheForTests();

    const rawToken = generateOpaqueTicketToken();
    const encrypted = encryptTicketToken(rawToken);

    expect(encrypted.startsWith("v3:")).toBe(true);
    expect(decryptTicketToken(encrypted)).toBe(rawToken);
  });

  it("rejects tampered ciphertext, tag, IV, or malformed payloads", () => {
    const rawToken = generateOpaqueTicketToken();
    const encrypted = encryptTicketToken(rawToken, TEST_KEY_HEX, "v1");
    const [version, iv, tag, ciphertext] = encrypted.split(":");

    // Tamper ciphertext
    const tamperedCiphertextBytes = Buffer.from(ciphertext!, "base64url");
    tamperedCiphertextBytes[0] = (tamperedCiphertextBytes[0] ?? 0) ^ 0xff;
    const tamperedCipher = [version, iv, tag, tamperedCiphertextBytes.toString("base64url")].join(
      ":"
    );
    expect(() => decryptTicketToken(tamperedCipher, TEST_KEY_HEX)).toThrow(TicketCryptoError);

    // Tamper auth tag
    const tamperedTagBytes = Buffer.from(tag!, "base64url");
    tamperedTagBytes[0] = (tamperedTagBytes[0] ?? 0) ^ 0xff;
    const tamperedTag = [version, iv, tamperedTagBytes.toString("base64url"), ciphertext].join(":");
    expect(() => decryptTicketToken(tamperedTag, TEST_KEY_HEX)).toThrow(TicketCryptoError);

    // Tamper IV
    const tamperedIvBytes = Buffer.from(iv!, "base64url");
    tamperedIvBytes[0] = (tamperedIvBytes[0] ?? 0) ^ 0xff;
    const tamperedIv = [version, tamperedIvBytes.toString("base64url"), tag, ciphertext].join(":");
    expect(() => decryptTicketToken(tamperedIv, TEST_KEY_HEX)).toThrow(TicketCryptoError);

    // Malformed formats
    expect(() => decryptTicketToken("not-valid", TEST_KEY_HEX)).toThrow(TicketCryptoError);
    expect(() => decryptTicketToken("v1:aa:bb:cc", TEST_KEY_HEX)).toThrow(TicketCryptoError);
    expect(() => decryptTicketToken("", TEST_KEY_HEX)).toThrow(TicketCryptoError);
  });

  it("rejects decryption with the wrong key and missing/invalid keys", () => {
    const rawToken = generateOpaqueTicketToken();
    const encrypted = encryptTicketToken(rawToken, TEST_KEY_HEX, "v1");

    expect(() => decryptTicketToken(encrypted, OTHER_KEY_HEX)).toThrow(TicketCryptoError);
    expect(() => encryptTicketToken(rawToken, "short-hex")).toThrow(TicketCryptoError);

    delete process.env.TICKET_ENCRYPTION_KEY;
    resetEnvCacheForTests();
    expect(() => encryptTicketToken(rawToken)).toThrow(/TICKET_ENCRYPTION_KEY/);
  });
});
