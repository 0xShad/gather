import { mkdtemp, readFile, rm, stat } from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ALLOWED_STORAGE_MIME_TYPES,
  LocalFilesystemStorageProvider,
  R2StorageProvider,
  StorageError,
  StorageValidationError,
  getStorageProvider,
  sanitizeStorageKey,
  validateUpload,
} from "@/server/adapters/storage";
import { resetEnvCacheForTests } from "@/server/env";

describe("storage adapter", () => {
  const tempDirs: string[] = [];
  const originalEnv = {
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
    R2_PUBLIC_BASE_URL: process.env.R2_PUBLIC_BASE_URL,
  };

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
    for (const [k, v] of Object.entries(originalEnv)) {
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
    resetEnvCacheForTests();
  });

  it("sanitizes valid keys and rejects path traversal or unsafe keys", () => {
    expect(sanitizeStorageKey("/events/evt-1/banner.png")).toBe("events/evt-1/banner.png");
    expect(sanitizeStorageKey("orgs/org_1/logo.webp")).toBe("orgs/org_1/logo.webp");

    const unsafeKeys = [
      "",
      "   ",
      "../secret.txt",
      "events/../../etc/passwd",
      "events/./banner.png",
      "events\\banner.png",
      "events/banner.png\0.jpg",
      "events//banner.png",
      "events/",
      "events/bad space.png",
    ];

    for (const key of unsafeKeys) {
      expect(() => sanitizeStorageKey(key)).toThrow(StorageValidationError);
    }
  });

  it("validates allowed MIME types and payload size limits", () => {
    const samplePayloads: Record<(typeof ALLOWED_STORAGE_MIME_TYPES)[number], Buffer> = {
      "image/png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      "image/jpeg": Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      "image/webp": Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"),
      "text/csv": Buffer.from("id,name\n1,Ada\n"),
      "application/pdf": Buffer.from("%PDF-1.4\n"),
    };

    for (const mime of ALLOWED_STORAGE_MIME_TYPES) {
      const validated = validateUpload({
        key: "uploads/test-file",
        contentType: mime,
        body: samplePayloads[mime],
      });
      expect(validated.contentType).toBe(mime);
    }

    expect(() =>
      validateUpload({
        key: "uploads/xss.svg",
        contentType: "image/svg+xml",
        body: Buffer.from("<svg/>"),
      })
    ).toThrow(StorageValidationError);

    expect(() =>
      validateUpload({
        key: "uploads/empty.png",
        contentType: "image/png",
        body: Buffer.alloc(0),
      })
    ).toThrow(StorageValidationError);

    expect(() =>
      validateUpload({
        key: "uploads/too-large.png",
        contentType: "image/png",
        body: Buffer.alloc(1024),
        maxBytes: 512,
      })
    ).toThrow(StorageValidationError);
  });

  it("writes, reads, and deletes objects in a local temp directory", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "gather-storage-test-"));
    tempDirs.push(tempDir);

    const provider = new LocalFilesystemStorageProvider({
      baseDir: tempDir,
      publicBaseUrl: "http://localhost:3000/uploads",
    });

    const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const putResult = await provider.putObject({
      key: "orgs/org-1/logo.png",
      contentType: "image/png",
      body: payload,
    });

    expect(putResult).toEqual({
      key: "orgs/org-1/logo.png",
      url: "http://localhost:3000/uploads/orgs/org-1/logo.png",
      size: payload.byteLength,
      contentType: "image/png",
    });

    const writtenPath = path.join(tempDir, "orgs", "org-1", "logo.png");
    const diskContent = await readFile(writtenPath);
    expect(diskContent.equals(payload)).toBe(true);

    await provider.deleteObject("orgs/org-1/logo.png");
    await expect(stat(writtenPath)).rejects.toThrow();
  });

  it("signs AWS SigV4 requests for R2StorageProvider and handles errors", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));

    const r2 = new R2StorageProvider({
      accountId: "acc123",
      accessKeyId: "key123",
      secretAccessKey: "secret123",
      bucketName: "gather-assets",
      publicBaseUrl: "https://cdn.gather.example.com",
    });

    const result = await r2.putObject({
      key: "events/e1/poster.webp",
      contentType: "image/webp",
      body: Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"),
    });

    expect(result.url).toBe("https://cdn.gather.example.com/events/e1/poster.webp");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [putUrl, putInit] = fetchMock.mock.calls[0]!;
    expect(putUrl).toBe(
      "https://acc123.r2.cloudflarestorage.com/gather-assets/events/e1/poster.webp"
    );
    expect(putInit?.method).toBe("PUT");
    const putHeaders = putInit?.headers as Record<string, string>;
    expect(putHeaders.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=key123\/\d{8}\/auto\/s3\/aws4_request/
    );
    expect(putHeaders["x-amz-content-sha256"]).toMatch(/^[0-9a-f]{64}$/);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(r2.deleteObject("events/e1/poster.webp")).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(r2.deleteObject("events/e1/poster.webp")).rejects.toThrow(StorageError);
  });

  it("selects LocalFilesystemStorageProvider or R2StorageProvider via getStorageProvider()", () => {
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;
    resetEnvCacheForTests();

    expect(getStorageProvider()).toBeInstanceOf(LocalFilesystemStorageProvider);

    process.env.R2_ACCOUNT_ID = "acc";
    process.env.R2_ACCESS_KEY_ID = "key";
    process.env.R2_SECRET_ACCESS_KEY = "secret";
    process.env.R2_BUCKET_NAME = "bucket";
    resetEnvCacheForTests();

    expect(getStorageProvider()).toBeInstanceOf(R2StorageProvider);
  });
});
