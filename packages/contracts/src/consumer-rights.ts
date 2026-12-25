import { z } from "zod";
const noUnsafeControls = (v: string) => !/\p{Cc}/u.test(v.replace(/[\n\t]/gu, ""));
const text = (max: number) => z.string().trim().min(1).max(max).refine(noUnsafeControls);
const common = {
  requestKey: z.uuid(),
  locale: z.enum(["de", "en"]),
  name: text(160),
  contract: text(600),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .refine((v) => !/[\p{Cc},;]/u.test(v)),
};
export const consumerDeclarationSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({ ...common, kind: z.literal("WITHDRAW") }),
    z.strictObject({
      ...common,
      kind: z.literal("CANCEL"),
      cancellationType: z.enum(["ORDINARY", "EXTRAORDINARY"]),
      reason: z.string().trim().max(1200).refine(noUnsafeControls),
      desiredEnd: z.union([z.literal(""), z.iso.date()]),
    }),
  ])
  .refine(
    (v) => v.kind !== "CANCEL" || v.cancellationType !== "EXTRAORDINARY" || v.reason.length > 0,
    { path: ["reason"], message: "Reason required for extraordinary cancellation" },
  );
export type ConsumerDeclaration = z.infer<typeof consumerDeclarationSchema>;
export type ConsumerReceipt = { id: string; receivedAt: string; receipt: string };
export function renderConsumerReceipt(input: ConsumerDeclaration, id: string, at: Date): string {
  const de = input.locale === "de",
    cancel = input.kind === "CANCEL";
  const label = de ? (cancel ? "Kündigung" : "Widerruf") : cancel ? "Cancellation" : "Withdrawal";
  const lines = [
    de ? "Sammlerraum · Eingangsbestätigung" : "Sammlerraum · Acknowledgement of receipt",
    de
      ? "Anbieter: Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Deutschland"
      : "Provider: Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Germany",
    "Kontakt / Contact: contact@kamilunavo.com",
    "Referenz / Reference: " + id,
    (de ? "Eingang (Datum und Uhrzeit, UTC): " : "Received (date and time, UTC): ") +
      at.toISOString(),
    (de
      ? "Übermittelt durch Betätigen der Schaltfläche: "
      : "Submitted by activating the button: ") +
      (de
        ? cancel
          ? "jetzt kündigen"
          : "Widerruf bestätigen"
        : cancel
          ? "cancel now"
          : "confirm withdrawal"),
    label,
    (de ? "Name: " : "Name: ") + input.name,
    (de ? "Vertrag: " : "Contract: ") + input.contract,
    (de ? "Bestätigungsadresse: " : "Confirmation address: ") + input.email,
  ];
  if (input.kind === "CANCEL") {
    lines.push(
      (de ? "Art: " : "Type: ") +
        (input.cancellationType === "ORDINARY"
          ? de
            ? "ordentlich"
            : "ordinary"
          : de
            ? "außerordentlich"
            : "extraordinary"),
    );
    if (input.reason) lines.push((de ? "Grund: " : "Reason: ") + input.reason);
    lines.push(
      (de ? "Gewünschtes Vertragsende: " : "Requested end: ") +
        (input.desiredEnd || (de ? "zum frühestmöglichen Zeitpunkt" : "earliest possible date")),
    );
  }
  lines.push(
    de
      ? "Deine Erklärung ist eingegangen. Diese Empfangsbestätigung stellt keine Entscheidung über Wirksamkeit, Ende oder Erstattung dar. Wir prüfen die Vertragszuordnung und bearbeiten die Erklärung; die gesetzliche Wirkung richtet sich nach dem Zugang und den geltenden Vorschriften."
      : "Your declaration has been received. This confirms receipt, not a decision on validity, termination date or any refund. We verify the matching contract and process the request; legal effect depends on receipt and applicable law.",
  );
  return lines.join("\n");
}
