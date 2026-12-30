import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import {
  parseJsonBody,
  updateMemberSchema,
  uuidSchema,
} from "@/server/modules/organizations/schemas";
import { removeMember, updateMember } from "@/server/modules/organizations/service";
import { errorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ organizationId: string; memberId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId, memberId } = await context.params;

    const orgCheck = uuidSchema.safeParse(organizationId);
    const memberCheck = uuidSchema.safeParse(memberId);
    if (!orgCheck.success || !memberCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId or memberId.", {
        status: 400,
        request,
      });
    }

    const body = await parseJsonBody(request, updateMemberSchema);
    if (!body.ok) {
      return body.response;
    }

    const updated = await updateMember(user.id, orgCheck.data, memberCheck.data, body.data);
    return okResponse(updated, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ organizationId: string; memberId: string }> }
) {
  try {
    const { user } = await requireAuth(request);
    const { organizationId, memberId } = await context.params;

    const orgCheck = uuidSchema.safeParse(organizationId);
    const memberCheck = uuidSchema.safeParse(memberId);
    if (!orgCheck.success || !memberCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId or memberId.", {
        status: 400,
        request,
      });
    }

    const result = await removeMember(user.id, orgCheck.data, memberCheck.data);
    return okResponse(result, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
