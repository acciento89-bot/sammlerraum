import { randomUUID } from "node:crypto";
import { it, expect } from "vitest";
import { createTestDatabaseClient } from "@sammlerraum/db/test-database";
import { createDsaNoticeService, recordDsaDecision } from "@sammlerraum/domain/consumer/dsa-notice";
import { createConsumerRightsMailDispatcher } from "./consumer-rights-mail";
import type { EmailMessage } from "@sammlerraum/email/types";
const dbUrl = process.env.SAMMLERRAUM_CONSUMER_TEST_DATABASE_URL;
it.runIf(Boolean(dbUrl))(
  "persists two simultaneous identical DSA notices once and queues individualized manual decision messages without content changes",
  async () => {
    const db = createTestDatabaseClient({ databaseUrl: dbUrl! });
    const key = randomUUID(),
      input = {
        requestKey: key,
        locale: "de" as const,
        url: "https://sammlerraum.de/de/demo/collection",
        reason: "TEST alleged unlawful public content, exact location",
        name: "Synthetic notice",
        email: "reporter@example.test",
        contactException: false,
        goodFaith: true as const,
      };
    try {
      const service = createDsaNoticeService(db, {
        hmacKey: Buffer.alloc(32, 7),
        appOrigin: "https://sammlerraum.de",
      });
      const [first, retry] = await Promise.all([service.submit(input), service.submit(input)]);
      expect(first).toEqual(retry);
      expect(await db.consumerRightsMail.count({ where: { requestId: first.id } })).toBe(2);
      const decision = {
        id: first.id,
        action: "RESTRICTED" as const,
        basis: "TERMS" as const,
        basisDetail: "Existing content rule — prohibited harassment",
        facts: "Bespoke reviewed case fact without irrelevant personal data",
        measure: "Visibility restricted after actual moderation",
        scope: "EU",
        duration: "Until reviewed",
        source: "NOTICE" as const,
        automation: "NONE" as const,
        automatedDetail: "",
        affectedEmail: "author@example.test",
      };
      await recordDsaDecision(db, "synthetic-admin", decision);
      const sent: EmailMessage[] = [];
      const worker = createConsumerRightsMailDispatcher(
        db,
        {
          send: async (m) => {
            sent.push(m);
            return { providerMessageId: m.messageId };
          },
        },
        { operatorEmail: "operator@example.test", appOrigin: "http://localhost:3121" },
        console,
      );
      await worker.dispatchOnce();
      expect(sent.filter((m) => m.to === "reporter@example.test")).toHaveLength(2);
      const affected = sent.find((m) => m.to === "author@example.test")!;
      expect(affected.text).toContain(decision.basisDetail);
      expect(affected.text).toContain(decision.facts);
      expect(affected.text).not.toContain(input.email);
      expect(
        (await db.consumerRightsRequest.findUniqueOrThrow({ where: { id: first.id } })).status,
      ).toBe("RESOLVED");
    } finally {
      await db.consumerRightsMail.deleteMany({ where: { request: { requestKey: key } } });
      await db.consumerRightsReview.deleteMany({ where: { request: { requestKey: key } } });
      await db.consumerRightsRequest.deleteMany({ where: { requestKey: key } });
      await db.$disconnect();
    }
  },
);
