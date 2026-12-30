import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import {
  createOrganizationSchema,
  paginationQuerySchema,
  parseJsonBody,
} from "@/server/modules/organizations/schemas";
import { createOrganization, listUserOrganizations } from "@/server/modules/organizations/service";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const url = new URL(request.url);
    const queryCheck = paginationQuerySchema.safeParse({
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    if (!queryCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid query parameters.", {
        status: 400,
        request,
        details: queryCheck.error.flatten(),
      });
    }

    const page = await listUserOrganizations(user.id, queryCheck.data);
    return okResponse(page, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const body = await parseJsonBody(request, createOrganizationSchema);
    if (!body.ok) {
      return body.response;
    }

    const organization = await createOrganization(user.id, body.data);
    return okResponse(organization, { status: 201, request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
