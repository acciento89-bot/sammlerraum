import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  consumerIntegrationEnabled,
  createConsumerTestFixture,
} from "@sammlerraum/db/test-consumer-rights-fixture";
import { createContractConfirmationService } from "./contract-confirmation";
import { createContractBinding } from "@sammlerraum/billing/consumer-contract-proof";
import { syntheticContractProof } from "../../../billing/src/testing/signed-contract";
it.runIf(consumerIntegrationEnabled())(
  "stores only a new pending owned contract snapshot, forbids mutation and does not activate or alter billing",
  async () => {
    const isolated = await createConsumerTestFixture();
    const db = isolated.db;
    const subjectId = randomUUID(),
      operationId = randomUUID(),
      requestKey = randomUUID(),
      key = Buffer.alloc(32, 9);
    const input = {
      operationId,
      subjectId,
      customerId: "cus_" + subjectId.replaceAll("-", ""),
      locale: "de",
      cadence: "MONTHLY",
      priceId: "price_fixture",
      currency: "eur",
      grossMinor: 499,
      subtotalMinor: 499,
      taxMinor: 80,
      termsVersion: "fixture-v1",
      terms: "Complete synthetic fixture terms and obligations.",
      disclosures: "Complete synthetic precontractual fixture information.",
      withdrawal: "Synthetic withdrawal instruction and model form.",
      seller: "Synthetic business provider and service contact",
      serviceStart: "IMMEDIATE_REQUESTED",
      earlyPerformanceRequest: true,
      acknowledgedPaymentForPerformance: true,
      acceptedAt: new Date().toISOString(),
    };
    try {
      await db.user.create({
        data: {
          id: subjectId,
          name: "Synthetic consumer",
          email: subjectId + "@example.invalid",
          emailVerified: true,
        },
      });
      await db.billingAccount.create({
        data: { subjectId, provider: "stripe_test", providerCustomerId: input.customerId },
      });
      await db.$executeRaw`INSERT INTO "BillingOperation"(id,"subjectId",provider,"requestKey","requestDigest",purpose,cadence,locale,"expiresAt") VALUES(${operationId}::uuid,${subjectId},'stripe_test',${requestKey}::uuid,${"0".repeat(64)},'CHECKOUT','MONTHLY','de',clock_timestamp()+interval '1 hour')`;
      const service = createContractConfirmationService(db, key);
      const snapshot = await service.reserve(subjectId, input);
      expect(snapshot.seal).toBe(createContractBinding(input, key).seal);
      await expect(
        service.reserve(subjectId, {
          ...input,
          terms: "Different synthetic terms and obligations.",
        }),
      ).rejects.toThrow();
      await expect(
        db.$executeRaw`UPDATE "ConsumerContractSnapshot" SET seal=${"0".repeat(64)} WHERE "operationId"=${operationId}::uuid`,
      ).rejects.toThrow();
      expect(await db.billingSubscription.count({ where: { subjectId } })).toBe(0);
      expect(await service.hasDeliveredConfirmation(subjectId, operationId)).toBe(false);
      const sessionId = "cs_" + subjectId.replaceAll("-", ""),
        subscriptionId = "sub_" + subjectId.replaceAll("-", "");
      await db.billingOperation.update({
        where: { id: operationId },
        data: {
          status: "READY",
          providerSessionId: sessionId,
          url: "https://checkout.stripe.com/synthetic",
        },
      });
      const proof = await syntheticContractProof(snapshot, key, sessionId, subscriptionId);
      const receiptId = await service.confirm(proof);
      expect(await service.confirm(proof)).toBe(receiptId);
      const document = await db.consumerRightsRequest.findUniqueOrThrow({
        where: { id: receiptId },
        include: { deliveries: true },
      });
      expect(document.receipt).toContain(input.terms);
      expect(document.receipt).toContain(input.withdrawal);
      expect(document.deliveries).toHaveLength(1);
      expect(document.deliveries[0]!.status).toBe("PENDING");
      expect(await service.hasDeliveredConfirmation(subjectId, operationId)).toBe(false);
      expect(await service.hasDeliveredConfirmation("wrong-user", operationId)).toBe(false);
      expect(await db.billingSubscription.count({ where: { subjectId } })).toBe(0);
      await expect(
        db.consumerRightsRequest.update({ where: { id: receiptId }, data: { receipt: "changed" } }),
      ).rejects.toThrow();
      // Simulate only sink acknowledgement, with a completed timestamp safely elapsed.
      await db.consumerRightsMail.update({
        where: { id: document.deliveries[0]!.id },
        data: { status: "SENT", sentAt: new Date() },
      });
      await new Promise((resolve) => setTimeout(resolve, 2200));
      expect(await service.hasDeliveredConfirmation(subjectId, operationId)).toBe(true);
    } finally {
      await isolated.cleanup();
    }
  },
);
