import { randomUUID } from "crypto";
import {
  DEFAULT_MAX_STORAGE_BYTES,
  StorageValidationError,
  getStorageProvider,
  validateUpload,
} from "@/server/adapters/storage";
import { prisma } from "@/server/db/prisma";
import { updateProfileSchema } from "./schemas";

const AVATAR_MIME_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

type AllowedAvatarMimeType = keyof typeof AVATAR_MIME_EXTENSIONS;

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
}

export interface UploadAvatarFileInput {
  buffer: Buffer;
  contentType: string;
  size: number;
}

export interface UploadAvatarResult {
  user: UserProfileDto;
  url: string;
  key: string;
}

export class ProfileValidationError extends Error {
  readonly code = "VALIDATION_ERROR" as const;
  readonly status = 400;
  readonly details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.name = "ProfileValidationError";
    this.details = details;
  }
}

export class ProfileNotFoundError extends Error {
  readonly code = "NOT_FOUND" as const;
  readonly status = 404;

  constructor(message = "User profile not found.") {
    super(message);
    this.name = "ProfileNotFoundError";
  }
}

const USER_PROFILE_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  emailVerified: true,
  createdAt: true,
} as const;

export async function getUserProfile(userId: string): Promise<UserProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PROFILE_SELECT,
  });

  if (!user) {
    throw new ProfileNotFoundError();
  }

  return user;
}

export async function updateUserProfile(userId: string, input: unknown): Promise<UserProfileDto> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ProfileValidationError(
      firstIssue?.message ?? "Invalid profile input.",
      parsed.error.flatten()
    );
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name },
    select: USER_PROFILE_SELECT,
  });

  return updated;
}

export async function uploadUserAvatar(
  userId: string,
  file: UploadAvatarFileInput
): Promise<UploadAvatarResult> {
  const normalizedMime =
    typeof file.contentType === "string"
      ? (file.contentType.split(";")[0]?.trim().toLowerCase() ?? "")
      : "";

  if (!(normalizedMime in AVATAR_MIME_EXTENSIONS)) {
    throw new ProfileValidationError(
      "Unsupported image MIME type. Allowed types: image/png, image/jpeg, image/webp."
    );
  }

  if (file.size > DEFAULT_MAX_STORAGE_BYTES) {
    throw new ProfileValidationError(
      `Upload size (${file.size} bytes) exceeds maximum allowed (${DEFAULT_MAX_STORAGE_BYTES} bytes).`
    );
  }

  const ext = AVATAR_MIME_EXTENSIONS[normalizedMime as AllowedAvatarMimeType];
  const key = `avatars/${userId}/${randomUUID()}.${ext}`;

  try {
    validateUpload({
      key,
      contentType: normalizedMime,
      body: file.buffer,
      maxBytes: DEFAULT_MAX_STORAGE_BYTES,
    });
  } catch (error) {
    if (error instanceof StorageValidationError) {
      throw new ProfileValidationError(error.message);
    }
    throw error;
  }

  const provider = getStorageProvider();
  let uploaded;
  try {
    uploaded = await provider.putObject({
      key,
      contentType: normalizedMime,
      body: file.buffer,
      maxBytes: DEFAULT_MAX_STORAGE_BYTES,
    });
  } catch (error) {
    if (error instanceof StorageValidationError) {
      throw new ProfileValidationError(error.message);
    }
    throw error;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { image: uploaded.url },
    select: USER_PROFILE_SELECT,
  });

  return {
    user,
    url: uploaded.url,
    key: uploaded.key,
  };
}
