import { randomUUID } from "node:crypto";
import { EmailSendError, type EmailProvider } from "@sammlerraum/email/types";
import type { createPrismaClient } from "@sammlerraum/db/create-client";
type Database = ReturnType<typeof createPrismaClient>;
export function createConsumerRightsMailDispatcher(
  db: Database,
  provider: EmailProvider,
  config: { operatorEmail: string; appOrigin: string },
  logger: Pick<Console, "error">,
  intervalMs = 2000,
) {
  let timer: ReturnType<typeof setInterval> | undefined, running: Promise<void> | undefined;
  async function dispatchOnce() {
    const now = new Date();
    // SMTP outcome after a crash cannot safely be assumed. Preserve for operator review.
    await db.consumerRightsMail.updateMany({
      where: { status: "SENDING", leaseUntil: { lte: now } },
      data: { status: "REVIEW", leaseToken: null, leaseUntil: null },
    });
    const candidates = await db.consumerRightsMail.findMany({
      where: { status: "PENDING", nextAttemptAt: { lte: now } },
      orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
      take: 16,
    });
    for (const candidate of candidates) {
      const leaseToken = randomUUID();
      const claim = await db.consumerRightsMail.updateMany({
        where: { id: candidate.id, status: "PENDING", nextAttemptAt: { lte: now } },
        data: {
          status: "SENDING",
          leaseToken,
          leaseUntil: new Date(Date.now() + 120000),
          attempts: { increment: 1 },
        },
      });
      if (claim.count !== 1) continue;
      const row = await db.consumerRightsMail.findUnique({
        where: { id: candidate.id },
        include: { request: true },
      });
      if (!row || row.leaseToken !== leaseToken) continue;
      try {
        const consumer = row.kind !== "OPERATOR";
        const defaultSubject =
          row.kind === "FINAL"
            ? row.request.locale === "de"
              ? "Sammlerraum · Bearbeitungsbestätigung"
              : "Sammlerraum · Confirmation of handling"
            : consumer
              ? row.request.locale === "de"
                ? "Sammlerraum · Eingangsbestätigung"
                : "Sammlerraum · Acknowledgement"
              : "Sammlerraum · Neue Rechtsanfrage";
        const text = consumer
          ? (row.messageText ?? row.request.receipt)
          : "Neue Erklärung eingegangen. Fallreferenz: " +
            row.request.id +
            "\nBitte im geschützten Inhaberbereich prüfen: " +
            new URL("/de/admin/consumer-rights", config.appOrigin).href;
        await provider.send(
          {
            deliveryId: row.id,
            to: consumer ? (row.targetEmail ?? row.request.email) : config.operatorEmail,
            subject: row.messageSubject ?? defaultSubject,
            text,
            messageId:
              "<" + row.id + ".consumer-rights@" + new URL(config.appOrigin).hostname + ">",
          },
          { signal: AbortSignal.timeout(45000) },
        );
        await db.consumerRightsMail.updateMany({
          where: { id: row.id, leaseToken, status: "SENDING" },
          data: { status: "SENT", sentAt: new Date(), leaseToken: null, leaseUntil: null },
        });
      } catch (error) {
        const retry =
          error instanceof EmailSendError && error.outcome === "NOT_ACCEPTED" && row.attempts < 4;
        await db.consumerRightsMail.updateMany({
          where: { id: row.id, leaseToken, status: "SENDING" },
          data: {
            status: retry ? "PENDING" : "REVIEW",
            nextAttemptAt: new Date(Date.now() + Math.min(row.attempts, 3) * 60000),
            leaseToken: null,
            leaseUntil: null,
          },
        });
        logger.error("Consumer rights email delivery pending review or retry");
      }
    }
  }
  return {
    dispatchOnce,
    start() {
      if (timer) throw Error("Consumer dispatcher already started");
      const tick = () => {
        if (running) return;
        running = dispatchOnce()
          .catch(() => logger.error("Consumer rights email scan failed"))
          .finally(() => {
            running = undefined;
          });
      };
      tick();
      timer = setInterval(tick, intervalMs);
      timer.unref();
    },
    async stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
      await running;
    },
  };
}
