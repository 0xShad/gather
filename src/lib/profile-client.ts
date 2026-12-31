import { ApiError, request } from "@/lib/api-client";
import { setCacheValue } from "@/lib/client-cache";

export const ALLOWED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AllowedAvatarType = (typeof ALLOWED_AVATAR_TYPES)[number];

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface UpdateProfileInput {
  name: string;
}

export interface UploadAvatarResult {
  user: UserProfile;
  url: string;
  key: string;
}

function unwrapUser(res: UserProfile | { user: UserProfile }): UserProfile {
  return res && typeof res === "object" && "user" in res ? res.user : res;
}

export function getProfile(signal?: AbortSignal): Promise<UserProfile> {
  return request<UserProfile | { user: UserProfile }>("/api/v1/me", {
    signal,
  }).then(unwrapUser);
}

export async function updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
  const res = await request<UserProfile | { user: UserProfile }>("/api/v1/me", {
    method: "PATCH",
    body: input,
  });
  const updated = unwrapUser(res);
  setCacheValue("/api/v1/me", { user: updated });
  return updated;
}

export async function uploadAvatar(file: File): Promise<UploadAvatarResult> {
  const formData = new FormData();
  formData.append("file", file);

  let res: Response;
  try {
    res = await fetch("/api/v1/me/avatar", {
      method: "POST",
      credentials: "include",
      body: formData,
    });
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Unable to reach the server. Check your connection and try again.",
      status: 0,
    });
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  const env = json as {
    ok?: boolean;
    requestId?: string;
    data?: UploadAvatarResult;
    error?: { code: string; message: string; details?: unknown };
    message?: string;
    code?: string;
  } | null;

  if (env && env.ok === true && env.data) {
    setCacheValue("/api/v1/me", { user: env.data.user });
    return env.data;
  }
  if (env && env.ok === false && env.error) {
    throw new ApiError({
      code: env.error.code,
      message: env.error.message,
      details: env.error.details,
      status: res.status,
      requestId: env.requestId,
    });
  }
  if (res.ok && env && "url" in env) {
    const result = env as unknown as UploadAvatarResult;
    setCacheValue("/api/v1/me", { user: result.user });
    return result;
  }

  throw new ApiError({
    code: env?.code ?? "UNKNOWN_ERROR",
    message: env?.message ?? `Request failed with status ${res.status}`,
    status: res.status,
  });
}
