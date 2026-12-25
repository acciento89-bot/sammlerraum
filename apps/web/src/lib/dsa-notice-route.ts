import { ApiError } from "@sammlerraum/contracts/errors";
import {
  dsaNoticeSchema,
  type DsaNotice,
  isOwnedNoticeUrl,
} from "@sammlerraum/contracts/dsa-notice";
import { apiRoute } from "./api/route-handler";
import { readBoundedBody } from "./api/read-bounded-body";
export function createDsaNoticePost(deps: {
  appOrigin: string;
  submit(input: DsaNotice): Promise<{ id: string; receivedAt: string; receipt: string }>;
}) {
  return apiRoute(async (request: Request) => {
    if (request.headers.get("origin") !== new URL(deps.appOrigin).origin)
      throw new ApiError("FORBIDDEN", 403, "Cross-origin request rejected");
    if (!/^application\/json(?:\s*;|$)/iu.test(request.headers.get("content-type") ?? ""))
      throw new ApiError("VALIDATION_ERROR", 400, "JSON required");
    let value: unknown;
    try {
      value = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(await readBoundedBody(request, 12288)),
      );
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError("VALIDATION_ERROR", 400, "Invalid JSON");
    }
    const parsed = dsaNoticeSchema.parse(value);
    if (!isOwnedNoticeUrl(parsed.url, deps.appOrigin))
      throw new ApiError("VALIDATION_ERROR", 400, "Exact Sammlerraum URL required");
    return Response.json(await deps.submit(parsed), {
      status: 201,
      headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer" },
    });
  });
}
