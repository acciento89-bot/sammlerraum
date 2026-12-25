ALTER TABLE "ConsumerRightsRequest" DROP CONSTRAINT "ConsumerRightsRequest_kind_check";
ALTER TABLE "ConsumerRightsRequest" ADD CONSTRAINT "ConsumerRightsRequest_kind_check" CHECK ("kind" IN ('CANCEL','WITHDRAW','DSA','DSA_MOD','CONTRACT'));
CREATE TABLE "ConsumerContractSnapshot" (
 "operationId" UUID PRIMARY KEY, "subjectId" TEXT NOT NULL, provider TEXT NOT NULL,
 seal CHAR(64) NOT NULL CHECK(seal ~ '^[a-f0-9]{64}$'), snapshot JSONB NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "ConsumerContractConfirmation" (
 "operationId" UUID PRIMARY KEY REFERENCES "ConsumerContractSnapshot"("operationId") ON DELETE RESTRICT,
 "requestId" UUID NOT NULL UNIQUE REFERENCES "ConsumerRightsRequest"(id) ON DELETE RESTRICT,
 provider TEXT NOT NULL, "sessionId" TEXT NOT NULL, "subscriptionId" TEXT NOT NULL,
 "eventId" TEXT NOT NULL, digest CHAR(64) NOT NULL CHECK(digest ~ '^[a-f0-9]{64}$'),
 "completedAt" TIMESTAMPTZ(3) NOT NULL, "serviceStartNotBefore" TIMESTAMPTZ(3) NOT NULL,
 UNIQUE(provider,"sessionId"), UNIQUE(provider,"subscriptionId"), UNIQUE(provider,"eventId")
);
CREATE FUNCTION guard_consumer_contract_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'CONSUMER_CONTRACT_EVIDENCE_IMMUTABLE'; END $$;
CREATE TRIGGER "ConsumerContractSnapshot_immutable" BEFORE UPDATE OR DELETE ON "ConsumerContractSnapshot" FOR EACH ROW EXECUTE FUNCTION guard_consumer_contract_evidence();
CREATE TRIGGER "ConsumerContractConfirmation_immutable" BEFORE UPDATE OR DELETE ON "ConsumerContractConfirmation" FOR EACH ROW EXECUTE FUNCTION guard_consumer_contract_evidence();
