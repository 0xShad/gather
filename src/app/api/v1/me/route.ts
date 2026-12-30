import { requireAuth, UnauthorizedError } from "@/server/modules/auth/session";
import { errorResponse, internalErrorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    return okResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
        },
      },
      { request }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return errorResponse("UNAUTHORIZED", error.message, {
        status: 401,
        request,
      });
    }
    return internalErrorResponse(error, request);
  }
}
