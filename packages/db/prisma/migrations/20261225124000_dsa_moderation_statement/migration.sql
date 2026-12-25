ALTER TABLE "ConsumerRightsRequest" DROP CONSTRAINT "ConsumerRightsRequest_kind_check";
ALTER TABLE "ConsumerRightsRequest" ADD CONSTRAINT "ConsumerRightsRequest_kind_check" CHECK ("kind" IN ('CANCEL','WITHDRAW','DSA','DSA_MOD'));
ALTER TABLE "ConsumerRightsRequest" ADD COLUMN "affectedUserId" TEXT;
CREATE INDEX "ConsumerRightsRequest_affectedUserId_receivedAt_idx" ON "ConsumerRightsRequest" ("affectedUserId","receivedAt");
