import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createTestDatabaseClient } from "@sammlerraum/db/test-database";
import {
  createConsumerRightsService,
  recordConsumerCompletion,
} from "@sammlerraum/domain/consumer/consumer-rights";
import {
  consumerCheckoutAvailable,
  consumerOperatorEmail,
} from "@sammlerraum/config/consumer-rights";
const url = process.env.SAMMLERRAUM_CONSUMER_TEST_DATABASE_URL;
const key = Buffer.alloc(32, 7);
it("rejects multiple recipients and blocks all new web checkout until actual contract-snapshot implementation", () => {
  expect(
    consumerOperatorEmail({ CONSUMER_OPERATOR_EMAIL: "a@example.test,b@example.test" }),
  ).toBeNull();
  expect(consumerOperatorEmail({ CONSUMER_OPERATOR_EMAIL: "a@example.test" })).toBe(
    "a@example.test",
  );
  const all = {
    CONSUMER_RIGHTS_DELIVERY_READY: "true",
    CONSUMER_TERMS_REVIEWED: "true",
    CONSUMER_BUSINESS_PHONE: "+492111234567",
    CONSUMER_OPERATOR_EMAIL: "operator@example.test",
  };
  expect(consumerCheckoutAvailable(all, "MONTHLY")).toBe(false);
  expect(consumerCheckoutAvailable(all, "YEARLY")).toBe(false);
});
it.runIf(Boolean(url))(
  "queues distinct customer completion only after verified identity, including actual effective date",
  async () => {
    const db = createTestDatabaseClient({ databaseUrl: url! });
    const requestKey = randomUUID();
    const input = {
      requestKey,
      kind: "CANCEL" as const,
      locale: "de" as const,
      name: "Fixture",
      contract: "Fixture agreement",
      email: "fixture@example.test",
      cancellationType: "ORDINARY" as const,
      reason: "",
      desiredEnd: "2027-01-30",
    };
    try {
      const fixture = await createConsumerRightsService(db, { hmacKey: key }).submit(input);
      const finalize = () =>
        db.$transaction((tx) =>
          recordConsumerCompletion(tx, "test-admin", {
            id: fixture.id,
            actualEnd: "2027-01-31",
            operatorNote: "Matching contract independently verified",
            customerMessage: "Actual termination recorded; no automatic payment action.",
            recipientVerified: true,
          }),
        );
      await expect(finalize()).rejects.toMatchObject({ status: 409 });
      await db.consumerRightsRequest.update({
        where: { id: fixture.id },
        data: { status: "VERIFIED" },
      });
      await finalize();
      const final = await db.consumerRightsMail.findUniqueOrThrow({
        where: { requestId_kind: { requestId: fixture.id, kind: "FINAL" } },
      });
      expect(final.messageText).toContain("2027-01-31");
      expect(final.messageText).toContain("2027-01-30");
      expect(final.status).toBe("PENDING");
      expect(
        await db.consumerRightsReview.count({
          where: { requestId: fixture.id, action: "RESOLVED" },
        }),
      ).toBe(1);
      await expect(finalize()).rejects.toMatchObject({ status: 409 });
    } finally {
      await db.consumerRightsMail.deleteMany({ where: { request: { requestKey } } });
      await db.consumerRightsReview.deleteMany({ where: { request: { requestKey } } });
      await db.consumerRightsRequest.deleteMany({ where: { requestKey } });
      await db.$disconnect();
    }
  },
);
