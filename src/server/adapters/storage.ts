import { createHash, createHmac } from "crypto";
import { mkdir, rm, writeFile } from "fs/promises";
import path from "path";
import { getEnv } from "@/server/env";

export const ALLOWED_STORAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/csv",
  "application/pdf",
] as const;

export type AllowedStorageMimeType = (typeof ALLOWED_STORAGE_MIME_TYPES)[number];

export const DEFAULT_MAX_STORAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const EMPTY_SHA256_HEX = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageError";
  }
}

export class StorageValidationError extends StorageError {
  constructor(message: string) {
    super(message);
    this.name = "StorageValidationError";
  }
}

export interface PutObjectInput {
  key: string;
  contentType: string;
  body: Uint8Array | Buffer;
  maxBytes?: number;
}

export interface PutObjectResult {
  key: string;
  url: string;
  size: number;
  contentType: AllowedStorageMimeType;
}

export interface StorageProvider {
  putObject(input: PutObjectInput): Promise<PutObjectResult>;
  deleteObject(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}

/**
 * Validates and normalizes an object storage key, rejecting path traversal and unsafe characters.
 */
export function sanitizeStorageKey(rawKey: string): string {
  if (typeof rawKey !== "string") {
    throw new StorageValidationError("Storage key must be a string.");
  }

  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.includes("\0") || trimmed.includes("\\")) {
    throw new StorageValidationError("Storage key contains invalid characters or is empty.");
  }

  const normalized = trimmed.replace(/^\/+/, "");
  if (!normalized || normalized.endsWith("/")) {
    throw new StorageValidationError("Storage key must point to a file object.");
  }

  const segments = normalized.split("/");
  for (const segment of segments) {
    if (!segment || segment === "." || segment === ".." || !SAFE_SEGMENT_PATTERN.test(segment)) {
      throw new StorageValidationError(`Unsafe storage key segment: "${segment}".`);
    }
  }

  return segments.join("/");
}

/**
 * Validates upload key, MIME type, and payload size before writing to storage.
 */
export function validateUpload(input: PutObjectInput): {
  key: string;
  contentType: AllowedStorageMimeType;
  body: Buffer;
} {
  const key = sanitizeStorageKey(input.key);
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_STORAGE_BYTES;

  if (typeof input.contentType !== "string") {
    throw new StorageValidationError("Content-Type must be a string.");
  }

  const normalizedMime = input.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!(ALLOWED_STORAGE_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
    throw new StorageValidationError(
      `Unsupported MIME type "${normalizedMime || "empty"}". Allowed types: ${ALLOWED_STORAGE_MIME_TYPES.join(", ")}.`
    );
  }

  if (!(input.body instanceof Uint8Array)) {
    throw new StorageValidationError("Upload body must be a Buffer or Uint8Array.");
  }

  if (input.body.byteLength === 0) {
    throw new StorageValidationError("Upload body must not be empty.");
  }

  if (input.body.byteLength > maxBytes) {
    throw new StorageValidationError(
      `Upload size (${input.body.byteLength} bytes) exceeds maximum allowed (${maxBytes} bytes).`
    );
  }

  const body = Buffer.isBuffer(input.body)
    ? input.body
    : Buffer.from(input.body.buffer, input.body.byteOffset, input.body.byteLength);

  if (normalizedMime === "image/png") {
    const isPng =
      body.length >= 4 &&
      body[0] === 0x89 &&
      body[1] === 0x50 &&
      body[2] === 0x4e &&
      body[3] === 0x47;
    if (!isPng) {
      throw new StorageValidationError("File content does not match image/png signature.");
    }
  } else if (normalizedMime === "image/jpeg") {
    const isJpeg = body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
    if (!isJpeg) {
      throw new StorageValidationError("File content does not match image/jpeg signature.");
    }
  } else if (normalizedMime === "image/webp") {
    const isWebp =
      body.length >= 12 &&
      body.subarray(0, 4).toString("ascii") === "RIFF" &&
      body.subarray(8, 12).toString("ascii") === "WEBP";
    if (!isWebp) {
      throw new StorageValidationError("File content does not match image/webp signature.");
    }
  }

  return {
    key,
    contentType: normalizedMime as AllowedStorageMimeType,
    body,
  };
}

export interface LocalFilesystemStorageOptions {
  baseDir?: string;
  publicBaseUrl?: string;
}

/**
 * Local filesystem StorageProvider for development and testing when R2 is not configured.
 */
export class LocalFilesystemStorageProvider implements StorageProvider {
  private readonly baseDir: string;
  private readonly publicBaseUrl: string;

  constructor(options?: LocalFilesystemStorageOptions) {
    this.baseDir = path.resolve(options?.baseDir ?? path.join(process.cwd(), ".local-storage"));
    this.publicBaseUrl = (options?.publicBaseUrl ?? "/api/v1/storage").replace(/\/+$/, "");
  }

  private resolveSafePath(sanitizedKey: string): string {
    const targetPath = path.resolve(this.baseDir, sanitizedKey);
    const baseWithSep = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;
    if (!targetPath.startsWith(baseWithSep)) {
      throw new StorageValidationError("Resolved storage path escapes base directory.");
    }
    return targetPath;
  }

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    const validated = validateUpload(input);
    const targetPath = this.resolveSafePath(validated.key);

    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, validated.body);

    return {
      key: validated.key,
      url: this.getPublicUrl(validated.key),
      size: validated.body.byteLength,
      contentType: validated.contentType,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const sanitizedKey = sanitizeStorageKey(key);
    const targetPath = this.resolveSafePath(sanitizedKey);
    await rm(targetPath, { force: true });
  }

  getPublicUrl(key: string): string {
    const sanitizedKey = sanitizeStorageKey(key);
    return `${this.publicBaseUrl}/${sanitizedKey}`;
  }
}

export interface R2StorageOptions {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl?: string;
}

function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeS3KeyPath(key: string): string {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Cloudflare R2 StorageProvider using S3-compatible AWS Signature V4 over fetch.
 */
export class R2StorageProvider implements StorageProvider {
  private readonly accountId: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly bucketName: string;
  private readonly publicBaseUrl: string;
  private readonly host: string;

  constructor(options: R2StorageOptions) {
    this.accountId = options.accountId;
    this.accessKeyId = options.accessKeyId;
    this.secretAccessKey = options.secretAccessKey;
    this.bucketName = options.bucketName;
    this.host = `${this.accountId}.r2.cloudflarestorage.com`;
    this.publicBaseUrl = (
      options.publicBaseUrl ?? `https://${this.host}/${encodeURIComponent(this.bucketName)}`
    ).replace(/\/+$/, "");
  }

  private signRequest(params: {
    method: "PUT" | "DELETE";
    sanitizedKey: string;
    payloadHash: string;
    contentType?: string;
    now?: Date;
  }): { url: string; headers: Record<string, string> } {
    const now = params.now ?? new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const region = "auto";
    const service = "s3";

    const canonicalUri = `/${encodeURIComponent(this.bucketName)}/${encodeS3KeyPath(params.sanitizedKey)}`;
    const url = `https://${this.host}${canonicalUri}`;

    const headerMap: Record<string, string> = {
      host: this.host,
      "x-amz-content-sha256": params.payloadHash,
      "x-amz-date": amzDate,
    };

    if (params.contentType) {
      headerMap["content-type"] = params.contentType;
    }

    const sortedHeaderNames = Object.keys(headerMap).sort();
    const canonicalHeaders = sortedHeaderNames.map((k) => `${k}:${headerMap[k]}\n`).join("");
    const signedHeaders = sortedHeaderNames.join(";");

    const canonicalRequest = [
      params.method,
      canonicalUri,
      "",
      canonicalHeaders,
      signedHeaders,
      params.payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, service);
    const kSigning = hmacSha256(kService, "aws4_request");
    const signature = hmacSha256(kSigning, stringToSign).toString("hex");

    const authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return {
      url,
      headers: {
        ...headerMap,
        Authorization: authorization,
      },
    };
  }

  async putObject(input: PutObjectInput): Promise<PutObjectResult> {
    const validated = validateUpload(input);
    const payloadHash = sha256Hex(validated.body);

    const signed = this.signRequest({
      method: "PUT",
      sanitizedKey: validated.key,
      payloadHash,
      contentType: validated.contentType,
    });

    const response = await fetch(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: new Uint8Array(validated.body),
    });

    if (!response.ok) {
      throw new StorageError(
        `R2 putObject failed for "${validated.key}" with status ${response.status}.`
      );
    }

    return {
      key: validated.key,
      url: this.getPublicUrl(validated.key),
      size: validated.body.byteLength,
      contentType: validated.contentType,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const sanitizedKey = sanitizeStorageKey(key);
    const signed = this.signRequest({
      method: "DELETE",
      sanitizedKey,
      payloadHash: EMPTY_SHA256_HEX,
    });

    const response = await fetch(signed.url, {
      method: "DELETE",
      headers: signed.headers,
    });

    if (!response.ok && response.status !== 404) {
      throw new StorageError(
        `R2 deleteObject failed for "${sanitizedKey}" with status ${response.status}.`
      );
    }
  }

  getPublicUrl(key: string): string {
    const sanitizedKey = sanitizeStorageKey(key);
    return `${this.publicBaseUrl}/${encodeS3KeyPath(sanitizedKey)}`;
  }
}

/**
 * Returns R2StorageProvider when R2 credentials are configured; otherwise falls back to
 * LocalFilesystemStorageProvider for local development.
 */
export function getStorageProvider(): StorageProvider {
  const env = getEnv();

  if (env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME) {
    return new R2StorageProvider({
      accountId: env.R2_ACCOUNT_ID,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      bucketName: env.R2_BUCKET_NAME,
      publicBaseUrl: env.R2_PUBLIC_BASE_URL,
    });
  }

  if (process.env.VERCEL) {
    throw new StorageError(
      "R2 storage credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME) are required on Vercel."
    );
  }

  return new LocalFilesystemStorageProvider();
}
