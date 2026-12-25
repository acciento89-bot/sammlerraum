import { createConsumerRightsPost } from "../../../../lib/consumer-rights-route";
import { createConsumerRightsService } from "@sammlerraum/domain/consumer/consumer-rights";
import { prisma } from "@sammlerraum/db/client";
import { serverEnv } from "@sammlerraum/config/server";
export const dynamic = "force-dynamic";
export const POST = createConsumerRightsPost({
  appOrigin: serverEnv.APP_ORIGIN,
  submit: createConsumerRightsService(prisma).submit,
});
