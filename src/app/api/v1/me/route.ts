import { requireAuth, UnauthorizedError } from "@/server/modules/auth/session";
import {
  getUserProfile,
  ProfileNotFoundError,
  ProfileValidationError,
  updateUserProfile,
} from "@/server/modules/profile/service";
import { errorResponse, internalErrorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const profile = await getUserProfile(user.id);
    return okResponse(
      {
        user: {
          id: profile.id,
          email: profile.email,
          name: profile.name,
          image: profile.image,
          emailVerified: profile.emailVerified,
          createdAt: profile.createdAt,
        },
      },
      { request, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return errorResponse("UNAUTHORIZED", error.message, {
        status: 401,
        request,
      });
    }
    if (error instanceof ProfileNotFoundError) {
      return errorResponse("NOT_FOUND", error.message, {
        status: 404,
        request,
      });
    }
    return internalErrorResponse(error, request);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAuth(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("BAD_REQUEST", "Request body must be valid JSON.", {
        status: 400,
        request,
      });
    }

    const updated = await updateUserProfile(user.id, body);
    return okResponse({ user: updated }, { request, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return errorResponse("UNAUTHORIZED", error.message, {
        status: 401,
        request,
      });
    }
    if (error instanceof ProfileValidationError) {
      return errorResponse("VALIDATION_ERROR", error.message, {
        status: 400,
        request,
        details: error.details,
      });
    }
    if (error instanceof ProfileNotFoundError) {
      return errorResponse("NOT_FOUND", error.message, {
        status: 404,
        request,
      });
    }
    return internalErrorResponse(error, request);
  }
}
