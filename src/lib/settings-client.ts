import { ApiError, request, type Organization, type Page } from "@/lib/api-client";
import { invalidateAllEventAndOrgCaches } from "@/lib/client-cache";

export interface UpdateOrganizationInput {
  name?: string;
  description?: string | null;
}

export interface AuditLogActor {
  id: string;
  name: string;
  email: string;
}

export interface AuditLogItem {
  id: string;
  organizationId: string | null;
  eventId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  requestId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: AuditLogActor | null;
}

export interface ListAuditLogsQuery {
  cursor?: string;
  limit?: number;
  action?: string;
}

export interface UploadEventCoverResult {
  url: string;
  key: string;
}

export function updateOrganization(orgId: string, input: UpdateOrganizationInput) {
  return request<Organization>(`/api/v1/organizations/${encodeURIComponent(orgId)}`, {
    method: "PATCH",
    body: input,
  });
}

export function listOrganizationAuditLogs(
  orgId: string,
  query: ListAuditLogsQuery = {},
  signal?: AbortSignal
) {
  const action = query.action?.trim();
  return request<Page<AuditLogItem>>(
    `/api/v1/organizations/${encodeURIComponent(orgId)}/audit-logs`,
    {
      query: {
        cursor: query.cursor,
        limit: query.limit ?? 25,
        action: action || undefined,
      },
      signal,
    }
  );
}

export async function uploadEventCover(
  eventId: string,
  file: File
): Promise<UploadEventCoverResult> {
  const formData = new FormData();
  formData.append("file", file);

  let res: Response;
  try {
    res = await fetch(`/api/v1/events/${encodeURIComponent(eventId)}/cover`, {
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
    data?: UploadEventCoverResult;
    error?: { code: string; message: string; details?: unknown };
    message?: string;
    code?: string;
  } | null;

  if (env && env.ok === true && env.data) {
    invalidateAllEventAndOrgCaches();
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

  if (res.ok && env?.data) {
    invalidateAllEventAndOrgCaches();
    return env.data;
  }

  throw new ApiError({
    code: env?.code ?? "UPLOAD_FAILED",
    message: env?.message ?? `Upload failed with status ${res.status}`,
    status: res.status,
  });
}
