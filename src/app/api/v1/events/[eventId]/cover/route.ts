import { DEFAULT_MAX_STORAGE_BYTES } from "@/server/adapters/storage";
import { requireAuth } from "@/server/modules/auth/session";
import { uploadEventCoverImage } from "@/server/modules/events/cover";
import { handleEventRouteError } from "@/server/modules/events/http";
import { errorResponse, getRequestId, okResponse } from "@/server/shared/http";
import { checkRateLimit } from "@/server/shared/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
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
    const { eventId } = await context.params;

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

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const requestId = getRequestId(request);
    const result = await uploadEventCoverImage(user.id, eventId, fileBuffer, file.type, requestId);

    return okResponse(result, { status: 201, request });
  } catch (error) {
    return handleEventRouteError(error, request);
  }
}
