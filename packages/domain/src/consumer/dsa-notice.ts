import { createHmac, randomUUID } from "node:crypto";
import { ApiError } from "@sammlerraum/contracts/errors";
import {
  dsaNoticeSchema,
  dsaDecisionSchema,
  type DsaNotice,
  isOwnedNoticeUrl,
} from "@sammlerraum/contracts/dsa-notice";
import type { createPrismaClient } from "@sammlerraum/db/create-client";
import { Prisma } from "@sammlerraum/db/search-sql";
import type { z } from "zod";
type DB = ReturnType<typeof createPrismaClient>;
export function createDsaNoticeService(db: DB, opts: { hmacKey: Buffer; appOrigin: string }) {
  if (opts.hmacKey.length < 32) throw Error("HMAC key too short");
  const hmac = (s: string) => createHmac("sha256", opts.hmacKey).update(s).digest("hex");
  return {
    async submit(raw: DsaNotice) {
      const input = dsaNoticeSchema.parse(raw);
      if (!isOwnedNoticeUrl(input.url, opts.appOrigin))
        throw new ApiError("VALIDATION_ERROR", 400, "Report exact Sammlerraum URL");
      const fingerprint = hmac("dsa/v1:" + JSON.stringify(input));
      return db.$transaction(
        async (tx) => {
          await tx.$queryRaw(
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"consumer-key:" + input.requestKey},0))::text`,
          );
          const old = await tx.consumerRightsRequest.findUnique({
            where: { requestKey: input.requestKey },
          });
          if (old) {
            if (old.fingerprint !== fingerprint)
              throw new ApiError("CONFLICT", 409, "Request key already used");
            return { id: old.id, receivedAt: old.receivedAt.toISOString(), receipt: old.receipt };
          }
          await tx.$queryRaw(
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"dsa-email:" + hmac(input.email.toLowerCase())},0))::text`,
          );
          const receivedAt = new Date();
          const recent = await tx.consumerRightsRequest.count({
            where: {
              kind: "DSA",
              email: { equals: input.email, mode: "insensitive" },
              receivedAt: { gte: new Date(receivedAt.getTime() - 600000) },
            },
          });
          if (recent >= 20)
            throw new ApiError(
              "RATE_LIMITED",
              429,
              "Please contact contact@kamilunavo.com to report directly",
            );
          const id = randomUUID();
          const receipt = [
            input.locale === "de"
              ? "Sammlerraum · Meldung eingegangen"
              : "Sammlerraum · Notice received",
            "Reference / Referenz: " + id,
            "UTC: " + receivedAt.toISOString(),
            "URL: " + input.url,
            "Begründung / Reason: " + input.reason,
            input.locale === "de"
              ? "Meldung wird sorgfältig, objektiv und zeitnah geprüft. Keine automatische Entfernung."
              : "Your notice will be reviewed diligently, objectively and in a timely manner. No automatic removal.",
            "Kontakt / Contact: contact@kamilunavo.com",
          ].join("\n");
          const saved = await tx.consumerRightsRequest.create({
            data: {
              id,
              requestKey: input.requestKey,
              fingerprint,
              kind: "DSA",
              locale: input.locale,
              email: input.email,
              declaration: input,
              receipt,
              receivedAt,
              deliveries: {
                create: [
                  { id: randomUUID(), kind: "OPERATOR" },
                  ...(input.email ? [{ id: randomUUID(), kind: "RECEIPT" }] : []),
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
export async function recordDsaDecision(
  db: DB,
  actor: string,
  raw: z.input<typeof dsaDecisionSchema>,
) {
  const input = dsaDecisionSchema.parse(raw);
  return db.$transaction(async (tx) => {
    const row = await tx.consumerRightsRequest.findUnique({ where: { id: input.id } });
    if (!row || row.kind !== "DSA" || row.status === "RESOLVED")
      throw new ApiError("CONFLICT", 409, "Open notice required");
    const changed = await tx.consumerRightsRequest.updateMany({
      where: { id: row.id, status: { not: "RESOLVED" } },
      data: {
        status: "RESOLVED",
        reviewedAt: new Date(),
        operatorNote: "DSA decision recorded; no automatic moderation",
      },
    });
    if (changed.count !== 1) throw new ApiError("CONFLICT", 409, "Notice already handled");
    const notice = dsaNoticeSchema.parse(row.declaration);
    const statement = [
      "Sammlerraum · Entscheidung / Decision",
      "Reference / Referenz: " + row.id,
      "URL: " + notice.url,
      "Datum / Date: " + new Date().toISOString(),
      "Entscheidung / Decision: " + input.action,
      "Grundlage / Basis: " + input.basis + " — " + input.basisDetail,
      "Tatsachen / Facts: " + input.facts,
      "Maßnahme / Measure: " + input.measure,
      "Geltungsbereich / Scope: " + input.scope,
      "Dauer / Duration: " + input.duration,
      "Auslöser / Source: " + input.source,
      "Automatisierung / Automation: " + input.automation + " " + input.automatedDetail,
      "Überprüfung und Rechtsbehelfe / Review and remedies: contact@kamilunavo.com (manuelle Überprüfung / manual review). Gesetzliche Rechtsbehelfe und gerichtlicher Rechtsschutz bleiben unberührt / Statutory remedies and court redress remain available. DSA Article 53: complaint to competent Digital Services Coordinator.",
    ].join("\n");
    await tx.consumerRightsReview.create({
      data: {
        requestId: row.id,
        operatorId: actor,
        action: "RESOLVED",
        note: "DSA individualized decision",
        decision: input,
      },
    });
    if (row.email)
      await tx.consumerRightsMail.create({
        data: {
          requestId: row.id,
          kind: "DECISION",
          targetEmail: row.email,
          messageSubject: "Sammlerraum · Entscheidung zur Meldung / Notice decision",
          messageText: [
            "Sammlerraum · Entscheidung zur Meldung / Notice decision",
            "Referenz / Reference: " + row.id,
            "URL: " + notice.url,
            "Entscheidung / Decision: " + input.action,
            "Rechtsgrundlage / Basis: " + input.basis,
            "Maßnahme / Measure: " + input.measure,
            "Kontakt / Contact: contact@kamilunavo.com",
            "Manuelle Überprüfung / Manual review; gesetzliche und gerichtliche Rechtsbehelfe bleiben unberührt / statutory and judicial remedies remain available.",
          ].join("\n"),
        },
      });
    if (input.action === "RESTRICTED")
      await tx.consumerRightsMail.create({
        data: {
          requestId: row.id,
          kind: "STATEMENT",
          targetEmail: input.affectedEmail,
          messageSubject: "Sammlerraum · Begründung / Statement of reasons",
          messageText: statement,
        },
      });
  });
}
