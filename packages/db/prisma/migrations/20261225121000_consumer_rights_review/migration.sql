CREATE TABLE "ConsumerRightsReview" (
 "id" UUID PRIMARY KEY, "requestId" UUID NOT NULL REFERENCES "ConsumerRightsRequest" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "operatorId" TEXT NOT NULL, "action" VARCHAR(16) NOT NULL CHECK ("action" IN ('VERIFIED','RESOLVED','RETRY')),
 "note" VARCHAR(1000) NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ConsumerRightsReview_requestId_createdAt_idx" ON "ConsumerRightsReview" ("requestId","createdAt");
