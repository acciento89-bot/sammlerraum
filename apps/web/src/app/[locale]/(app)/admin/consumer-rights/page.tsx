import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../../../lib/auth";
import { requireAdmin } from "../../../../../lib/admin-users";
import { prisma } from "@sammlerraum/db/client";
import { setRequestLocale } from "next-intl/server";
import { recordConsumerCompletion } from "@sammlerraum/domain/consumer/consumer-rights";
import { recordDsaDecision } from "@sammlerraum/domain/consumer/dsa-notice";
import { dsaDecisionSchema } from "@sammlerraum/contracts/dsa-notice";
import { z } from "zod";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { robots: { index: false, follow: false } };
async function ownAdmin(locale: "de" | "en") {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true, disableRefresh: true },
  });
  if (!session) redirect(`/${locale}/login`);
  try {
    await requireAdmin(prisma, session.user.id);
  } catch {
    notFound();
  }
  return session.user.id;
}
export default async function ConsumerOperations({
  params,
}: {
  params: Promise<{ locale: "de" | "en" }>;
}) {
  const { locale } = await params;
  if (locale !== "de" && locale !== "en") notFound();
  setRequestLocale(locale);
  await ownAdmin(locale);
  const records = await prisma.consumerRightsRequest.findMany({
    where: {
      OR: [{ status: { not: "RESOLVED" } }, { deliveries: { some: { status: { not: "SENT" } } } }],
    },
    include: { deliveries: true, reviews: { orderBy: { createdAt: "asc" } } },
    orderBy: { receivedAt: "asc" },
    take: 100,
  });
  async function review(form: FormData) {
    "use server";
    const userId = await ownAdmin(locale);
    const input = z
      .object({
        id: z.uuid(),
        action: z.enum(["VERIFIED", "RESOLVED", "RETRY"]),
        note: z.string().trim().min(12).max(600),
      })
      .parse({ id: form.get("id"), action: form.get("action"), note: form.get("note") });
    await prisma.$transaction(async (tx) => {
      await requireAdmin(tx, userId);
      if (input.action === "RETRY") {
        const mail = await tx.consumerRightsMail.findUnique({ where: { id: input.id } });
        if (!mail || mail.status !== "REVIEW") return;
        const changed = await tx.consumerRightsMail.updateMany({
          where: { id: input.id, status: "REVIEW" },
          data: { status: "PENDING", nextAttemptAt: new Date(), attempts: 0 },
        });
        if (changed.count !== 1) return;
        await tx.consumerRightsReview.create({
          data: {
            requestId: mail.requestId,
            operatorId: userId,
            action: "RETRY",
            note: input.note,
          },
        });
        await tx.consumerRightsRequest.update({
          where: { id: mail.requestId },
          data: {
            operatorNote:
              `Operator ${userId}: Zustellung geprüft / delivery checked — ${input.note}`.slice(
                0,
                1000,
              ),
            reviewedAt: new Date(),
          },
        });
      } else if (input.action === "RESOLVED") {
        await recordConsumerCompletion(tx, userId, {
          id: input.id,
          actualEnd: String(form.get("actualEnd") ?? ""),
          operatorNote: input.note,
          customerMessage: String(form.get("customerMessage") ?? ""),
          recipientVerified: (form.get("recipientVerified") === "on") as true,
        });
      } else {
        const changed = await tx.consumerRightsRequest.updateMany({
          where: { id: input.id, status: input.action === "VERIFIED" ? "PENDING" : "VERIFIED" },
          data: {
            status: input.action,
            reviewedAt: new Date(),
            operatorNote: `Operator ${userId}: ${input.note}`.slice(0, 1000),
          },
        });
        if (changed.count === 1)
          await tx.consumerRightsReview.create({
            data: {
              requestId: input.id,
              operatorId: userId,
              action: input.action,
              note: input.note,
            },
          });
      }
    });
    redirect(`/${locale}/admin/consumer-rights`);
  }
  async function decide(form: FormData) {
    "use server";
    const userId = await ownAdmin(locale);
    const input = dsaDecisionSchema.parse(
      Object.fromEntries(
        [
          "id",
          "action",
          "basis",
          "basisDetail",
          "facts",
          "measure",
          "scope",
          "duration",
          "source",
          "automation",
          "automatedDetail",
          "affectedEmail",
        ].map((key) => [key, String(form.get(key) ?? "")]),
      ),
    );
    if (input.action === "RESTRICTED" && form.get("recipientVerified") !== "on")
      throw Error("Verified recipient required");
    await recordDsaDecision(prisma, userId, input);
    redirect("/" + locale + "/admin/consumer-rights");
  }
  const de = locale === "de";
  return (
    <section className="account-shell consumer-rights-shell">
      <a href={`/${locale}/admin`}>{de ? "Zurück zum Inhaberbereich" : "Back to owner area"}</a>
      <h1>
        {de
          ? "Verbrauchererklärungen und Inhaltsmeldungen"
          : "Consumer declarations and content notices"}
      </h1>
      <p>
        {de
          ? "Vertraulicher Arbeitsvorrat. Prüfe Vertragszuordnung und Identität, bearbeite die Erklärung entsprechend ihrem Zugang und dokumentiere die Ausführung. Keine dieser Schaltflächen löst eine Stripe-Kündigung oder Rückzahlung aus. Bei unklarer Mailzustellung vor Wiederholung klären, ob der Beleg bereits empfangen wurde."
          : "Confidential work queue. Verify identity and contract, handle the declaration based on its receipt and document completion. No button cancels or refunds in Stripe. For uncertain delivery, establish whether the acknowledgement was received before retrying."}
      </p>
      <p>
        {records.length}{" "}
        {de
          ? "offene Fälle (älteste zuerst, maximal 100)"
          : "open cases (oldest first, maximum 100)"}
      </p>
      {records.map((row) => (
        <article key={row.id} className="settings-card consumer-receipt">
          <h2>
            {row.kind} · {row.status}
          </h2>
          <pre>{row.receipt}</pre>
          {row.kind === "DSA_MOD" && !row.email && (
            <p role="status">
              {de
                ? "Keine unabhängig verifizierte E-Mail vorhanden: Begründung im Konto bereitgestellt. Operativ zeitnah alternativen Kontakt prüfen."
                : "No independently verified email: statement is available in account. Operator should promptly check alternate contact."}
            </p>
          )}
          {row.kind === "DSA" && (
            <p>
              {de
                ? "Kontaktadresse der meldenden Person (vertraulich): "
                : "Reporter email (confidential): "}
              {row.email || (de ? "Nicht angegeben" : "Not provided")}
            </p>
          )}
          {row.reviews.length > 0 && (
            <ol>
              {row.reviews.map((event) => (
                <li key={event.id}>
                  <time dateTime={event.createdAt.toISOString()}>
                    {event.createdAt.toISOString()}
                  </time>{" "}
                  · {event.action} · {event.note}
                </li>
              ))}
            </ol>
          )}
          <ul>
            {row.deliveries.map((mail) => (
              <li key={mail.id}>
                {mail.kind} · {mail.status} · {mail.attempts}{" "}
                {mail.status !== "SENT" &&
                  Date.now() - row.receivedAt.getTime() > 600000 &&
                  (de ? "· Zustellung prüfen" : "· Delivery overdue")}
                {mail.status === "REVIEW" && (
                  <form action={review}>
                    <input type="hidden" name="id" value={mail.id} />
                    <input type="hidden" name="action" value="RETRY" />
                    <label>
                      {de
                        ? "Zustellung geprüft – Grund für erneute Zustellung"
                        : "Delivery checked – reason for retry"}
                      <input name="note" minLength={12} maxLength={600} required />
                    </label>
                    <button>{de ? "Erneuten Versand einreihen" : "Queue retry"}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {row.kind === "DSA" && row.status !== "RESOLVED" && (
            <form className="consumer-rights-form" action={decide}>
              <p>
                {de
                  ? "Dokumentiere nur tatsächlich geprüfte Entscheidungen, und verwende keine vertraulichen Angaben in der Begründung. Dieses Formular moderiert keine Inhalte."
                  : "Record only actual reviewed decisions. Exclude confidential information from reasons. This form does not moderate content."}
              </p>
              <input type="hidden" name="id" value={row.id} />
              <label>
                {de ? "Entscheidung" : "Decision"}
                <select name="action">
                  <option value="NO_ACTION">{de ? "Keine Beschränkung" : "No restriction"}</option>
                  <option value="RESTRICTED">
                    {de ? "Tatsächlich eingeschränkt" : "Actually restricted"}
                  </option>
                  <option value="RESTORED">{de ? "Wiederhergestellt" : "Restored"}</option>
                </select>
              </label>
              <label>
                {de ? "Grundlage" : "Basis"}
                <select name="basis">
                  <option value="NONE">
                    {de ? "Keine Beschränkungsgrundlage" : "No restriction basis"}
                  </option>
                  <option value="TERMS">Terms</option>
                  <option value="LAW">Law</option>
                </select>
              </label>
              {(
                [
                  ["basisDetail", "Grundlage im Detail / Detailed basis", 1000],
                  ["facts", "Tatsachen / Facts", 1500],
                  ["measure", "Maßnahme / Measure", 600],
                  ["scope", "Geltungsbereich / Scope", 200],
                  ["duration", "Dauer / Duration", 200],
                ] as const
              ).map(([name, label, max]) => (
                <label key={name}>
                  {label}
                  <textarea name={name} maxLength={max} required />
                </label>
              ))}
              <label>
                Auslöser / Source
                <select name="source">
                  <option value="NOTICE">Notice</option>
                  <option value="OWN_INITIATIVE">Own initiative</option>
                </select>
              </label>
              <label>
                Automatisierung / Automation
                <select name="automation">
                  <option value="NONE">None</option>
                  <option value="USED">Used</option>
                </select>
              </label>
              <label>
                Details of automation
                <textarea name="automatedDetail" maxLength={1000} />
              </label>
              <label>
                {de
                  ? "Unabhängig geprüfte E-Mail der betroffenen Person (bei Beschränkung)"
                  : "Independently verified affected recipient email (for restrictions)"}
                <input type="email" name="affectedEmail" maxLength={254} />
              </label>
              <label>
                <input type="checkbox" name="recipientVerified" />
                {de ? "Empfänger unabhängig überprüft" : "Recipient independently verified"}
              </label>
              <button>
                {de
                  ? "Entscheidung dokumentieren und Mitteilung einreihen"
                  : "Record decision and queue notices"}
              </button>
            </form>
          )}
          {row.kind !== "DSA" && row.kind !== "DSA_MOD" && row.status !== "RESOLVED" && (
            <form className="consumer-rights-form" action={review}>
              <input type="hidden" name="id" value={row.id} />
              <input
                type="hidden"
                name="action"
                value={row.status === "PENDING" ? "VERIFIED" : "RESOLVED"}
              />
              <label>
                {row.status === "PENDING"
                  ? de
                    ? "Identitäts- und Vertragsprüfung dokumentieren (keine Zugangsdaten)"
                    : "Record verification (no credentials)"
                  : de
                    ? "Manuelle Bearbeitung und Verbraucherbestätigung dokumentieren"
                    : "Record manual handling and consumer communication"}
                <textarea name="note" required minLength={12} maxLength={600} />
              </label>
              {row.status === "VERIFIED" && (
                <>
                  <label>
                    {de ? "Tatsächlich bestätigtes Wirksamkeitsdatum" : "Verified effective date"}
                    <input name="actualEnd" type="date" required />
                  </label>
                  <label>
                    {de
                      ? "Bestätigung an Verbraucher (keine Zugangsdaten)"
                      : "Customer confirmation (no credentials)"}
                    <textarea name="customerMessage" minLength={12} maxLength={2000} required />
                  </label>
                  <label>
                    <input name="recipientVerified" type="checkbox" required />
                    {de ? "Empfänger unabhängig überprüft" : "Recipient independently verified"}
                  </label>
                </>
              )}
              <button>
                {row.status === "PENDING"
                  ? de
                    ? "Als geprüft markieren"
                    : "Mark verified"
                  : de
                    ? "Bearbeitung abschließen"
                    : "Mark handled"}
              </button>
            </form>
          )}
        </article>
      ))}
    </section>
  );
}
