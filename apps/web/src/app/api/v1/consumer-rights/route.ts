import { createConsumerRightsPost } from "../../../../lib/consumer-rights-route";
import { createConsumerRightsService } from "@sammlerraum/domain/consumer/consumer-rights";
import { prisma } from "@sammlerraum/db/client";
import { createHmac } from "node:crypto";
import { parseAuthEnv, serverEnv } from "@sammlerraum/config/server";
export const dynamic = "force-dynamic";
export const POST = createConsumerRightsPost({
  appOrigin: serverEnv.APP_ORIGIN,
  submit: createConsumerRightsService(prisma, {
    hmacKey: createHmac("sha256", parseAuthEnv(process.env).BETTER_AUTH_SECRET)
      .update("sammlerraum/rights/fingerprint/v1")
      .digest(),
  }).submit,
});
