import { createDsaNoticePost } from "../../../../../lib/dsa-notice-route";
import { createDsaNoticeService } from "@sammlerraum/domain/consumer/dsa-notice";
import { prisma } from "@sammlerraum/db/client";
import { createHmac } from "node:crypto";
import { parseAuthEnv, serverEnv } from "@sammlerraum/config/server";
export const dynamic = "force-dynamic";
export const POST = createDsaNoticePost({
  appOrigin: serverEnv.APP_ORIGIN,
  submit: createDsaNoticeService(prisma, {
    appOrigin: serverEnv.APP_ORIGIN,
    hmacKey: createHmac("sha256", parseAuthEnv(process.env).BETTER_AUTH_SECRET)
      .update("sammlerraum/rights/fingerprint/v1")
      .digest(),
  }).submit,
});
