ALTER TABLE "ConsumerRightsRequest" DROP CONSTRAINT "ConsumerRightsRequest_kind_check";
ALTER TABLE "ConsumerRightsRequest" ADD CONSTRAINT "ConsumerRightsRequest_kind_check" CHECK ("kind" IN ('CANCEL','WITHDRAW','DSA'));
ALTER TABLE "ConsumerRightsMail" DROP CONSTRAINT "ConsumerRightsMail_kind_check";
ALTER TABLE "ConsumerRightsMail" ADD CONSTRAINT "ConsumerRightsMail_kind_check" CHECK ("kind" IN ('RECEIPT','OPERATOR','FINAL','DECISION','STATEMENT'));
ALTER TABLE "ConsumerRightsMail" ADD COLUMN "targetEmail" VARCHAR(254), ADD COLUMN "messageSubject" VARCHAR(240);
ALTER TABLE "ConsumerRightsReview" ADD COLUMN "decision" JSONB;
