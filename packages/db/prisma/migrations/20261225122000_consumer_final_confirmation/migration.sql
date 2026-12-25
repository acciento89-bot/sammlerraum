ALTER TABLE "ConsumerRightsReview" ADD COLUMN "actualEndAt" DATE, ADD COLUMN "customerMessage" VARCHAR(2000);
ALTER TABLE "ConsumerRightsMail" ADD COLUMN "messageText" TEXT;
ALTER TABLE "ConsumerRightsMail" DROP CONSTRAINT "ConsumerRightsMail_kind_check";
ALTER TABLE "ConsumerRightsMail" ADD CONSTRAINT "ConsumerRightsMail_kind_check" CHECK ("kind" IN ('RECEIPT','OPERATOR','FINAL'));
