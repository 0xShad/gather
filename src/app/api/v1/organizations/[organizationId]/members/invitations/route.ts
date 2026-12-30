import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import {
  inviteMemberSchema,
  parseJsonBody,
  uuidSchema,
} from "@/server/modules/organizations/schemas";
import { inviteMember } from "@/server/modules/organizations/service";
import { errorResponse, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  try {
    const rateLimit = await checkRateLimit(request, "auth");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const { user } = await requireAuth(request);
    const { organizationId } = await context.params;
    const idCheck = uuidSchema.safeParse(organizationId);
    if (!idCheck.success) {
      return errorResponse("VALIDATION_ERROR", "Invalid organizationId.", {
        status: 400,
        request,
      });
    }

    const body = await parseJsonBody(request, inviteMemberSchema);
    if (!body.ok) {
      return body.response;
    }

    const invitation = await inviteMember(user.id, idCheck.data, body.data);
    return okResponse(invitation, { status: 201, request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
