import { createHmac, randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError } from "@sammlerraum/contracts/errors";
import {
  consumerDeclarationSchema,
  renderConsumerReceipt,
  type ConsumerDeclaration,
} from "@sammlerraum/contracts/consumer-rights";
import type { createPrismaClient } from "@sammlerraum/db/create-client";
import { Prisma } from "@sammlerraum/db/search-sql";
type Database = ReturnType<typeof createPrismaClient>;
export function createConsumerRightsService(
  db: Database,
  options: { hmacKey: Buffer; now?: () => Date },
) {
  const now = options.now ?? (() => new Date());
  if (options.hmacKey.length < 32) throw new Error("HMAC key too short");
  const hmac = (value: string) => createHmac("sha256", options.hmacKey).update(value).digest("hex");
  return {
    async submit(raw: ConsumerDeclaration) {
      const input = consumerDeclarationSchema.parse(raw);
      const canonical = JSON.stringify(input);
      const fingerprint = hmac("consumer-declaration/v1:" + canonical);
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
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"consumer-email:" + hmac(input.email.toLowerCase())},0))::text`,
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

const completionSchema = z.strictObject({
  id: z.uuid(),
  actualEnd: z.iso.date(),
  operatorNote: z.string().trim().min(12).max(600),
  customerMessage: z.string().trim().min(12).max(2000),
  recipientVerified: z.literal(true),
});
export async function recordConsumerCompletion(
  tx: Prisma.TransactionClient,
  operatorId: string,
  raw: z.input<typeof completionSchema>,
) {
  const input = completionSchema.parse(raw);
  const row = await tx.consumerRightsRequest.findUnique({ where: { id: input.id } });
  if (!row || row.status !== "VERIFIED" || !["CANCEL", "WITHDRAW"].includes(row.kind))
    throw new ApiError("CONFLICT", 409, "Verified open declaration required");
  const declaration = consumerDeclarationSchema.parse(row.declaration);
  const date = new Date(input.actualEnd + "T00:00:00Z");
  const changed = await tx.consumerRightsRequest.updateMany({
    where: { id: row.id, status: "VERIFIED" },
    data: { status: "RESOLVED", reviewedAt: new Date(), operatorNote: input.operatorNote },
  });
  if (changed.count !== 1) throw new ApiError("CONFLICT", 409, "Declaration already handled");
  const de = row.locale === "de";
  const messageText = [
    de ? "Sammlerraum · Bearbeitungsbestätigung" : "Sammlerraum · Confirmation of handling",
    "Referenz / Reference: " + row.id,
    "Eingang / Receipt: " + row.receivedAt.toISOString(),
    ...(declaration.kind === "CANCEL"
      ? [
          (de ? "Gewünschtes Vertragsende: " : "Requested end: ") +
            (declaration.desiredEnd || (de ? "frühestmöglich" : "earliest possible")),
        ]
      : []),
    (de ? "Tatsächlich bestätigtes Wirksamkeitsdatum: " : "Verified effective date: ") +
      input.actualEnd,
    "Datum der Bestätigung / Confirmation date: " + new Date().toISOString(),
    input.customerMessage,
    "Kontakt / Contact: contact@kamilunavo.com",
  ].join("\n");
  await tx.consumerRightsReview.create({
    data: {
      requestId: row.id,
      operatorId,
      action: "RESOLVED",
      note: input.operatorNote,
      actualEndAt: date,
      customerMessage: input.customerMessage,
    },
  });
  await tx.consumerRightsMail.create({ data: { requestId: row.id, kind: "FINAL", messageText } });
}
