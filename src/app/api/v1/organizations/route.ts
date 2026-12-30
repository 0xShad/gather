import { requireAuth } from "@/server/modules/auth/session";
import { mapRouteError } from "@/server/modules/organizations/errors";
import { createOrganizationSchema, parseJsonBody } from "@/server/modules/organizations/schemas";
import { createOrganization, listUserOrganizations } from "@/server/modules/organizations/service";
import { okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const organizations = await listUserOrganizations(user.id);
    return okResponse(organizations, { request });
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
