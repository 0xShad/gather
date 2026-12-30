import { DEFAULT_MAX_STORAGE_BYTES } from "@/server/adapters/storage";
import { requireAuth, UnauthorizedError } from "@/server/modules/auth/session";
import { ProfileValidationError, uploadUserAvatar } from "@/server/modules/profile/service";
import { errorResponse, internalErrorResponse, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRateLimit(request, "upload");
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > DEFAULT_MAX_STORAGE_BYTES) {
        return errorResponse(
          "VALIDATION_ERROR",
          `Upload size exceeds maximum allowed (${DEFAULT_MAX_STORAGE_BYTES} bytes).`,
          { status: 413, request }
        );
      }
    }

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
