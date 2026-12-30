import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import {
  parseJsonBody,
  updateOrganizationSchema,
  uuidSchema,
} from "@/server/modules/organizations/schemas";
import { getOrganization, updateOrganization } from "@/server/modules/organizations/service";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const idCheck = uuidSchema.safeParse(organizationId);
    if (!idCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId.", {
        status: 400,
        request,
      });
    }

    const organization = await getOrganization(user.id, idCheck.data);
    return okResponse(organization, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const idCheck = uuidSchema.safeParse(organizationId);
    if (!idCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId.", {
        status: 400,
        request,
      });
    }

    const body = await parseJsonBody(request, updateOrganizationSchema);
    if (!body.ok) {
      return body.response;
    }

    const organization = await updateOrganization(user.id, idCheck.data, body.data);
    return okResponse(organization, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
