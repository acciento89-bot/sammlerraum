CREATE TABLE "ConsumerRightsRequest" (
 "id" UUID PRIMARY KEY, "requestKey" UUID NOT NULL UNIQUE, "fingerprint" VARCHAR(64) NOT NULL,
 "kind" VARCHAR(8) NOT NULL CHECK ("kind" IN ('CANCEL','WITHDRAW')),
 "locale" VARCHAR(2) NOT NULL CHECK ("locale" IN ('de','en')),
 "email" VARCHAR(254) NOT NULL, "declaration" JSONB NOT NULL, "receipt" TEXT NOT NULL,
 "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','VERIFIED','RESOLVED')),
 "reviewedAt" TIMESTAMPTZ(3), "operatorNote" VARCHAR(1000)
);
CREATE INDEX "ConsumerRightsRequest_status_receivedAt_idx" ON "ConsumerRightsRequest" ("status","receivedAt");
CREATE INDEX "ConsumerRightsRequest_email_receivedAt_idx" ON "ConsumerRightsRequest" ("email","receivedAt");
CREATE TABLE "ConsumerRightsMail"(
 "id" UUID PRIMARY KEY, "requestId" UUID NOT NULL REFERENCES "ConsumerRightsRequest" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "kind" VARCHAR(12) NOT NULL CHECK ("kind" IN ('RECEIPT','OPERATOR')),
 "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','SENDING','SENT','REVIEW')),
 "attempts" INT NOT NULL DEFAULT 0 CHECK("attempts">=0),
 "leaseToken" UUID, "leaseUntil" TIMESTAMPTZ(3), "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMPTZ(3),
 UNIQUE("requestId","kind")
);
CREATE INDEX "ConsumerRightsMail_status_nextAttemptAt_idx" ON "ConsumerRightsMail" ("status","nextAttemptAt");
