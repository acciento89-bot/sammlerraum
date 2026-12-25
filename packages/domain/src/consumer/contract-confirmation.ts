import { randomUUID } from "node:crypto";
import {
  createContractBinding,
  isVerifiedContractProof,
  type VerifiedContractProof,
  type ContractBinding,
} from "@sammlerraum/billing/consumer-contract-proof";
import { Prisma } from "@sammlerraum/db/search-sql";
import type { createPrismaClient } from "@sammlerraum/db/create-client";
type DB = ReturnType<typeof createPrismaClient>;
type Reserved = {
  operationId: string;
  subjectId: string;
  provider: string;
  seal: string;
  snapshot: unknown;
};
const requireProof = (v: unknown): never => {
  throw Error("Contract evidence rejected: " + String(v));
};
export function createContractConfirmationService(db: DB, key: Buffer) {
  return {
    async reserve(
      authenticatedSubject: string,
      reviewedServerSnapshot: unknown,
    ): Promise<ContractBinding> {
      const binding = createContractBinding(reviewedServerSnapshot, key),
        s = binding.snapshot;
      if (s.subjectId !== authenticatedSubject) return requireProof("subject mismatch");
      return db.$transaction(async (tx) => {
        const [operation] = await tx.$queryRaw<{ provider: string; status: string }[]>(
          Prisma.sql`SELECT op.provider,op.status FROM "BillingOperation" op JOIN "BillingAccount" a ON a."subjectId"=op."subjectId" AND a.provider=op.provider JOIN "user" u ON u.id=op."subjectId" WHERE op.id=${s.operationId}::uuid AND op."subjectId"=${authenticatedSubject} AND op.purpose='CHECKOUT' AND op.cadence='MONTHLY' AND op.locale=${s.locale} AND a."providerCustomerId"=${s.customerId} AND u."emailVerified" AND op."expiresAt">clock_timestamp() FOR UPDATE OF op`,
        );
        if (!operation) return requireProof("owned checkout required");
        const [old] = await tx.$queryRaw<Reserved[]>(
          Prisma.sql`SELECT * FROM "ConsumerContractSnapshot" WHERE "operationId"=${s.operationId}::uuid`,
        );
        if (old) {
          if (old.seal !== binding.seal) return requireProof("immutable snapshot conflict");
          return binding;
        }
        if (operation.status !== "PENDING") return requireProof("new pending checkout required");
        await tx.$queryRaw(
          Prisma.sql`INSERT INTO "ConsumerContractSnapshot"("operationId","subjectId",provider,seal,snapshot) VALUES(${s.operationId}::uuid,${s.subjectId},${operation.provider},${binding.seal},${JSON.stringify(s)}::jsonb)`,
        );
        return binding;
      });
    },
    async confirm(proof: VerifiedContractProof): Promise<string> {
      if (!isVerifiedContractProof(proof)) return requireProof("signed provider proof required");
      const s = proof.binding.snapshot;
      return db.$transaction(async (tx) => {
        const [saved] = await tx.$queryRaw<Reserved[]>(
          Prisma.sql`SELECT * FROM "ConsumerContractSnapshot" WHERE "operationId"=${s.operationId}::uuid FOR UPDATE`,
        );
        if (
          !saved ||
          saved.provider !== (proof.liveMode ? "stripe_live" : "stripe_test") ||
          saved.seal !== proof.binding.seal ||
          createContractBinding(s, key).seal !== saved.seal ||
          createContractBinding(saved.snapshot, key).seal !== saved.seal
        )
          return requireProof("stored proof binding mismatch");
        const [old] = await tx.$queryRaw<
          { sessionId: string; subscriptionId: string; requestId: string }[]
        >(
          Prisma.sql`SELECT "sessionId","subscriptionId","requestId" FROM "ConsumerContractConfirmation" WHERE "operationId"=${s.operationId}::uuid`,
        );
        if (old) {
          if (old.sessionId !== proof.sessionId || old.subscriptionId !== proof.subscriptionId)
            return requireProof("session replay mismatch");
          return old.requestId;
        }
        const [recipient] = await tx.$queryRaw<{ email: string; provider: string }[]>(
          Prisma.sql`SELECT u.email,op.provider FROM "BillingOperation" op JOIN "BillingAccount" a ON a."subjectId"=op."subjectId" AND a.provider=op.provider JOIN "user" u ON u.id=op."subjectId" WHERE op.id=${s.operationId}::uuid AND op."subjectId"=${s.subjectId} AND op.status='READY' AND op."providerSessionId"=${proof.sessionId} AND a."providerCustomerId"=${s.customerId} AND u."emailVerified" FOR SHARE OF op,u`,
        );
        if (
          !recipient ||
          recipient.provider !== saved.provider ||
          !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/u.test(recipient.email)
        )
          return requireProof("verified recipient or bound checkout missing");
        const id = randomUUID(),
          de = s.locale === "de";
        const receipt = [
          de ? "Sammlerraum · Vertragsbestätigung" : "Sammlerraum · Contract confirmation",
          "Reference / Referenz: " + id,
          "Checkout: " + proof.sessionId,
          "Zeitpunkt / Time: " + proof.completedAt,
          "Anbieter / Seller: " + s.seller,
          "Preis / Gross price: " +
            (s.grossMinor / 100).toFixed(2) +
            " EUR / " +
            (de ? "monatlich" : "monthly"),
          "Steuer enthalten / Included tax: " + (s.taxMinor / 100).toFixed(2) + " EUR",
          "Version: " + s.termsVersion,
          "Vertragsbedingungen / Terms:\n" + s.terms,
          "Vorvertragliche Informationen / Precontractual information:\n" + s.disclosures,
          "Widerrufsbelehrung und Formular / Withdrawal instruction and model form:\n" +
            s.withdrawal,
          "Ausdrücklicher Wunsch sofortiger Leistung / Express early performance request: " +
            s.earlyPerformanceRequest,
          "Bestätigung möglicher anteiliger Zahlung / Acknowledgement of potential proportionate payment: " +
            s.acknowledgedPaymentForPerformance,
          "Zustimmungszeitpunkt / Acceptance time: " + s.acceptedAt,
          "Gewählter Leistungsbeginn / Selected performance start: " + s.serviceStart,
        ].join("\n\n");
        await tx.consumerRightsRequest.create({
          data: {
            id,
            requestKey: id,
            fingerprint: saved.seal,
            kind: "CONTRACT",
            locale: s.locale,
            email: recipient.email,
            declaration: {
              operationId: s.operationId,
              sessionId: proof.sessionId,
              termsVersion: s.termsVersion,
            },
            receipt,
            status: "RESOLVED",
            affectedUserId: s.subjectId,
            deliveries: {
              create: [
                {
                  id: randomUUID(),
                  kind: "FINAL",
                  targetEmail: recipient.email,
                  messageSubject: de
                    ? "Sammlerraum · Vertragsbestätigung"
                    : "Sammlerraum · Contract confirmation",
                  messageText: receipt,
                },
              ],
            },
          },
        });
        await tx.$queryRaw(
          Prisma.sql`INSERT INTO "ConsumerContractConfirmation"("operationId","requestId",provider,"sessionId","subscriptionId","eventId",digest,"completedAt","serviceStartNotBefore") VALUES(${s.operationId}::uuid,${id}::uuid,${saved.provider},${proof.sessionId},${proof.subscriptionId},${proof.eventId},${proof.digest},${new Date(proof.completedAt)},${new Date(proof.serviceStartNotBefore)})`,
        );
        return id;
      });
    },
    async hasDeliveredConfirmation(subjectId: string, operationId: string): Promise<boolean> {
      const [result] = await db.$queryRaw<{ ready: boolean }[]>(
        Prisma.sql`SELECT EXISTS(SELECT 1 FROM "ConsumerContractConfirmation" c JOIN "ConsumerContractSnapshot" s USING("operationId") JOIN "ConsumerRightsMail" m ON m."requestId"=c."requestId" AND m.kind='FINAL' WHERE c."operationId"=${operationId}::uuid AND s."subjectId"=${subjectId} AND m.status='SENT' AND c."serviceStartNotBefore"<=clock_timestamp()) AS ready`,
      );
      return result?.ready === true;
    },
  };
}
