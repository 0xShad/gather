import {
  cachedFetch,
  clearClientCache,
  invalidateAllEventAndOrgCaches,
  invalidateCacheByPrefix,
  isCacheableGetPath,
  isClientCacheEnabled,
} from "@/lib/client-cache";

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly requestId?: string;
  readonly details?: unknown;

  constructor(init: {
    code: string;
    message: string;
    status: number;
    requestId?: string;
    details?: unknown;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.code = init.code;
    this.status = init.status;
    this.requestId = init.requestId;
    this.details = init.details;
  }
}

export type OrgRole = "OWNER" | "ADMIN" | "ORGANIZER" | "CHECKIN_STAFF";

export interface User {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
  createdAt?: string;
}
export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  role?: OrgRole;
  createdAt?: string;
}
export interface Member {
  id: string;
  userId: string;
  email: string;
  name?: string | null;
  role: OrgRole;
  status?: string;
  createdAt?: string;
}
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
  cache?: RequestCache;
}

export const AUTH_USER_HINT_KEY = "gather:authUser";
export const LAST_ORG_ID_KEY = "gather:lastOrgId";

export function clearSessionHints(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(AUTH_USER_HINT_KEY);
    window.sessionStorage.removeItem(LAST_ORG_ID_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

function buildPath(path: string, query?: RequestOptions["query"]): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function executeRequest<T>(
  fullPath: string,
  method: Method,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(fullPath, {
      method,
      credentials: "include",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Unable to reach the server. Check your connection and try again.",
      status: 0,
    });
  }

  let json: unknown = null;
  if (res.status !== 204) {
    try {
      json = await res.json();
    } catch {
      json = null;
    }
  }
  const env = json as {
    ok?: boolean;
    requestId?: string;
    data?: T;
    error?: ApiErrorBody;
    // Better Auth style errors
    message?: string;
    code?: string;
  } | null;

  if (res.status === 401) {
    clearClientCache();
    clearSessionHints();
  }

  if (env && env.ok === true) return env.data as T;
  if (env && env.ok === false && env.error) {
    throw new ApiError({
      code: env.error.code,
      message: env.error.message,
      details: env.error.details,
      status: res.status,
      requestId: env.requestId,
    });
  }
  if (res.ok) return (env ?? (null as unknown)) as T; // non-enveloped success (Better Auth)
  throw new ApiError({
    code: env?.code ?? "UNKNOWN_ERROR",
    message: env?.message ?? `Request failed with status ${res.status}`,
    status: res.status,
  });
}

function invalidateForMutation(fullPath: string): void {
  if (
    fullPath.startsWith("/api/v1/organizations") ||
    fullPath.startsWith("/api/v1/events") ||
    fullPath.startsWith("/api/v1/registrations") ||
    fullPath.startsWith("/api/v1/tickets")
  ) {
    invalidateAllEventAndOrgCaches();
  } else if (fullPath.startsWith("/api/v1/me")) {
    invalidateCacheByPrefix("/api/v1/me");
  }
}

/** Low-level fetch wrapper that unwraps Gather's `{ ok, requestId, data | error }` envelope. */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const fullPath = buildPath(path, opts.query);

  if (
    method === "GET" &&
    opts.cache !== "no-store" &&
    isClientCacheEnabled() &&
    isCacheableGetPath(fullPath)
  ) {
    try {
      return await cachedFetch(fullPath, () => executeRequest<T>(fullPath, method, opts.body), {
        signal: opts.signal,
      });
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError({
        code: "NETWORK_ERROR",
        message: "Unable to reach the server. Check your connection and try again.",
        status: 0,
      });
    }
  }

  const result = await executeRequest<T>(fullPath, method, opts.body, opts.signal);
  if (method !== "GET") {
    invalidateForMutation(fullPath);
  }
  return result;
}

// ---- Auth (Better Auth, /api/auth/*) ----
export interface VerifyEmailOtpResult {
  status?: boolean;
  token?: string | null;
  user?: User | null;
}

export const signUpEmail = async (input: { name: string; email: string; password: string }) => {
  clearClientCache();
  clearSessionHints();
  return request<VerifyEmailOtpResult>("/api/auth/sign-up/email", { method: "POST", body: input });
};
export const signInEmail = async (input: { email: string; password: string }) => {
  clearClientCache();
  clearSessionHints();
  return request<unknown>("/api/auth/sign-in/email", { method: "POST", body: input });
};
export const verifyEmailOtp = async (email: string, otp: string) => {
  clearClientCache();
  clearSessionHints();
  return request<VerifyEmailOtpResult>("/api/auth/email-otp/verify-email", {
    method: "POST",
    body: { email, otp },
  });
};
export const sendVerificationOtp = async (email: string) =>
  request<{ success?: boolean }>("/api/auth/email-otp/send-verification-otp", {
    method: "POST",
    body: { email, type: "email-verification" },
  });
export async function signOut() {
  try {
    return await request<unknown>("/api/auth/sign-out", { method: "POST", body: {} });
  } finally {
    clearClientCache();
    clearSessionHints();
  }
}
export const getMe = (signal?: AbortSignal) =>
  request<User | { user: User }>("/api/v1/me", { signal }).then((r) =>
    r && typeof r === "object" && "user" in r ? r.user : r
  );

// ---- Organizations ----
export const listOrganizations = (signal?: AbortSignal) =>
  request<Organization[] | Page<Organization>>("/api/v1/organizations", { signal }).then((r) =>
    Array.isArray(r) ? r : r.items
  );
export const createOrganization = (input: { name: string; slug: string; description?: string }) =>
  request<Organization>("/api/v1/organizations", { method: "POST", body: input });
export const getOrganization = (id: string, signal?: AbortSignal) =>
  request<Organization>(`/api/v1/organizations/${encodeURIComponent(id)}`, { signal });
export const updateOrganization = (
  id: string,
  input: { name?: string; description?: string | null }
) =>
  request<Organization>(`/api/v1/organizations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });

// ---- Members & invitations ----
export const listMembers = (
  id: string,
  params: { cursor?: string; limit?: number } = {},
  signal?: AbortSignal
) =>
  request<Page<Member>>(`/api/v1/organizations/${encodeURIComponent(id)}/members`, {
    query: { cursor: params.cursor, limit: params.limit ?? 25 },
    signal,
  });
export const inviteMember = (id: string, input: { email: string; role: OrgRole }) =>
  request<unknown>(`/api/v1/organizations/${encodeURIComponent(id)}/members/invitations`, {
    method: "POST",
    body: input,
  });
export const acceptInvitation = (token: string) =>
  request<{ organizationId: string }>("/api/v1/organizations/invitations/accept", {
    method: "POST",
    body: { token },
  });
export const updateMember = (id: string, memberId: string, input: { role?: OrgRole }) =>
  request<Member>(
    `/api/v1/organizations/${encodeURIComponent(id)}/members/${encodeURIComponent(memberId)}`,
    { method: "PATCH", body: input }
  );
export const removeMember = (id: string, memberId: string) =>
  request<unknown>(
    `/api/v1/organizations/${encodeURIComponent(id)}/members/${encodeURIComponent(memberId)}`,
    { method: "DELETE" }
  );
