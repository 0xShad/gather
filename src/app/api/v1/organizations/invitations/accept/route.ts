import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import { acceptInvitationSchema, parseJsonBody } from "@/server/modules/organizations/schemas";
import { acceptInvitation } from "@/server/modules/organizations/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const body = await parseJsonBody(request, acceptInvitationSchema);
    if (!body.ok) {
      return body.response;
    }

    const result = await acceptInvitation(user.id, user.email, body.data.token);
    return okResponse(result, { request });
  } catch (error) {
    return mapRouteError(error, request);
  }
}
