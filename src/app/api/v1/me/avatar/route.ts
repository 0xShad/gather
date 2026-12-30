import { requireAuth, UnauthorizedError } from "@/server/modules/auth/session";
import { ProfileValidationError, uploadUserAvatar } from "@/server/modules/profile/service";
import { errorResponse, internalErrorResponse, okResponse } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorResponse("BAD_REQUEST", "Request must be multipart/form-data.", {
        status: 400,
        request,
      });
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return errorResponse("VALIDATION_ERROR", "A file field is required.", {
        status: 400,
        request,
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadUserAvatar(user.id, {
      buffer,
      contentType: file.type,
      size: file.size,
    });

    return okResponse(result, {
      request,
      headers: { "Cache-Control": "no-store" },
    });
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
    return internalErrorResponse(error, request);
  }
}
