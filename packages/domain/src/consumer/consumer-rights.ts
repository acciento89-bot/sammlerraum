import { createHash, randomUUID } from "node:crypto";
import { ApiError } from "@sammlerraum/contracts/errors";
import {
  consumerDeclarationSchema,
  renderConsumerReceipt,
  type ConsumerDeclaration,
} from "@sammlerraum/contracts/consumer-rights";
import type { createPrismaClient } from "@sammlerraum/db/create-client";
import { Prisma } from "@sammlerraum/db/search-sql";
type Database = ReturnType<typeof createPrismaClient>;
export function createConsumerRightsService(db: Database, now = () => new Date()) {
  return {
    async submit(raw: ConsumerDeclaration) {
      const input = consumerDeclarationSchema.parse(raw);
      const canonical = JSON.stringify(input);
      const fingerprint = createHash("sha256").update(canonical).digest("hex");
      // Serialize duplicate requests and bounded anonymous recipient traffic before writes.
      // The declaration itself is never gated on a user login or confirmation of an account.
      return db.$transaction(
        async (tx) => {
          await tx.$queryRaw(
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"consumer-key:" + input.requestKey},0))::text`,
          );
          const existing = await tx.consumerRightsRequest.findUnique({
            where: { requestKey: input.requestKey },
          });
          if (existing) {
            if (existing.fingerprint !== fingerprint)
              throw new ApiError("CONFLICT", 409, "Request key already used");
            return {
              id: existing.id,
              receivedAt: existing.receivedAt.toISOString(),
              receipt: existing.receipt,
            };
          }
          await tx.$queryRaw(
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"consumer-email:" + input.email.toLowerCase()},0))::text`,
          );
          const receivedAt = now();
          const recent = await tx.consumerRightsRequest.count({
            where: {
              email: { equals: input.email, mode: "insensitive" },
              receivedAt: { gte: new Date(receivedAt.getTime() - 10 * 60 * 1000) },
            },
          });
          if (recent >= 20)
            throw new ApiError(
              "RATE_LIMITED",
              429,
              "Too many requests; contact contact@kamilunavo.com directly to submit your declaration",
            );
          const id = randomUUID(),
            receipt = renderConsumerReceipt(input, id, receivedAt);
          const saved = await tx.consumerRightsRequest.create({
            data: {
              id,
              requestKey: input.requestKey,
              fingerprint,
              kind: input.kind,
              locale: input.locale,
              email: input.email,
              declaration: input,
              receivedAt,
              receipt,
              deliveries: {
                create: [
                  { id: randomUUID(), kind: "RECEIPT" },
                  { id: randomUUID(), kind: "OPERATOR" },
                ],
              },
            },
          });
          return {
            id: saved.id,
            receivedAt: saved.receivedAt.toISOString(),
            receipt: saved.receipt,
          };
        },
        { maxWait: 3000, timeout: 10000 },
      );
    },
  };
}
