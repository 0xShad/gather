import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { StorageValidationError, sanitizeStorageKey } from "@/server/adapters/storage";
import { getEnv } from "@/server/env";
import { errorResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const IMAGE_EXTENSION_MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function GET(request: Request, context: { params: Promise<{ key: string[] }> }) {
  if (process.env.VERCEL) {
    return errorResponse("NOT_FOUND", "Local storage serving is disabled.", {
      status: 404,
      request,
    });
  }

  const env = getEnv();
  if (env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME) {
    return errorResponse("NOT_FOUND", "Local storage serving is disabled.", {
      status: 404,
      request,
    });
  }

  const { key: segments } = await context.params;
  const rawKey = Array.isArray(segments) ? segments.join("/") : "";

  let sanitizedKey: string;
  try {
    sanitizedKey = sanitizeStorageKey(rawKey);
  } catch (error) {
    if (error instanceof StorageValidationError) {
      return errorResponse("BAD_REQUEST", "Invalid storage key.", { status: 400, request });
    }
    throw error;
  }

  const ext = path.extname(sanitizedKey).toLowerCase();
  const contentType = IMAGE_EXTENSION_MIME_MAP[ext];
  if (!contentType) {
    return errorResponse("NOT_FOUND", "File not found.", { status: 404, request });
  }

  const baseDir = path.resolve(path.join(process.cwd(), ".local-storage"));
  const targetPath = path.resolve(baseDir, sanitizedKey);
  const baseWithSep = baseDir.endsWith(path.sep) ? baseDir : `${baseDir}${path.sep}`;
  if (!targetPath.startsWith(baseWithSep)) {
    return errorResponse("BAD_REQUEST", "Invalid storage path.", { status: 400, request });
  }

  try {
    const fileBytes = await readFile(targetPath);
    return new NextResponse(new Uint8Array(fileBytes), {
      status: 200,
      headers: {
        "content-type": contentType,
        "x-content-type-options": "nosniff",
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return errorResponse("NOT_FOUND", "File not found.", { status: 404, request });
  }
}
