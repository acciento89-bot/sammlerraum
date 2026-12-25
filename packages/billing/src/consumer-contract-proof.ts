import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type Stripe from "stripe";
import { z } from "zod";
const money = z.number().int().nonnegative().max(100_000_000);
const txt = z.string().trim().min(12).max(40000);
const snapshotSchema = z
  .strictObject({
    operationId: z.uuid(),
    subjectId: z.string().min(1).max(255),
    customerId: z.string().regex(/^cus_[a-zA-Z0-9_]+$/u),
    locale: z.enum(["de", "en"]),
    cadence: z.literal("MONTHLY"),
    priceId: z.string().regex(/^price_[a-zA-Z0-9_]+$/u),
    currency: z.literal("eur"),
    grossMinor: money.min(1),
    subtotalMinor: money,
    taxMinor: money,
    termsVersion: z.string().min(1).max(120),
    terms: txt,
    disclosures: txt,
    withdrawal: txt,
    seller: txt,
    serviceStart: z.enum(["IMMEDIATE_REQUESTED", "AFTER_WITHDRAWAL_PERIOD"]),
    earlyPerformanceRequest: z.boolean(),
    acknowledgedPaymentForPerformance: z.boolean(),
    acceptedAt: z.iso.datetime(),
  })
  .refine((v) => v.taxMinor <= v.grossMinor && v.subtotalMinor === v.grossMinor, {
    message: "Inclusive gross or tax mismatch",
  })
  .refine(
    (v) =>
      v.serviceStart === "IMMEDIATE_REQUESTED"
        ? v.earlyPerformanceRequest && v.acknowledgedPaymentForPerformance
        : !v.earlyPerformanceRequest && !v.acknowledgedPaymentForPerformance,
    { message: "Explicit separate early performance choice required" },
  );
export type ContractSnapshot = z.infer<typeof snapshotSchema>;
export type ContractBinding = { snapshot: ContractSnapshot; seal: string };
export function createContractBinding(raw: unknown, key: Buffer): ContractBinding {
  if (key.length < 32) throw Error("Contract binding key required");
  const snapshot = snapshotSchema.parse(raw);
  return Object.freeze({
    snapshot: Object.freeze(snapshot),
    seal: createHmac("sha256", key)
      .update("sammlerraum/contract/v1:" + JSON.stringify(snapshot))
      .digest("hex"),
  });
}
const sameSeal = (a: string, b: string) =>
  /^[a-f0-9]{64}$/u.test(a) &&
  /^[a-f0-9]{64}$/u.test(b) &&
  timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
export type ContractLineItem = {
  priceId: string;
  currency: string;
  quantity: number;
  interval: string;
  intervalCount: number;
  taxBehavior: string;
  amountTotal: number;
};
const proofBrand: unique symbol = Symbol("verified checkout proof");
export type VerifiedContractProof = {
  readonly [proofBrand]: true;
  binding: ContractBinding;
  sessionId: string;
  subscriptionId: string;
  eventId: string;
  digest: string;
  liveMode: boolean;
  completedAt: string;
  serviceStartNotBefore: string;
};
export async function verifyContractCheckout(input: {
  stripe: Stripe;
  secret: string;
  key: Buffer;
  binding: ContractBinding;
  expectedSessionId: string;
  liveMode: boolean;
  raw: Buffer;
  signature: string;
  readLineItem: (sessionId: string, signal: AbortSignal) => Promise<ContractLineItem>;
}): Promise<VerifiedContractProof> {
  const binding = createContractBinding(input.binding.snapshot, input.key),
    s = binding.snapshot;
  if (
    !sameSeal(binding.seal, input.binding.seal) ||
    input.raw.length > 262144 ||
    input.signature.length > 4096 ||
    !input.secret
  )
    throw Error("Invalid contract proof");
  const event = input.stripe.webhooks.constructEvent(input.raw, input.signature, input.secret, 300);
  if (
    !["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(
      event.type,
    ) ||
    event.livemode !== input.liveMode
  )
    throw Error("Not a verified checkout completion");
  const session = event.data.object as Stripe.Checkout.Session;
  const details = session.total_details;
  if (
    session.id !== input.expectedSessionId ||
    session.customer !== s.customerId ||
    session.client_reference_id !== s.subjectId ||
    session.mode !== "subscription" ||
    session.status !== "complete" ||
    session.payment_status !== "paid" ||
    typeof session.subscription !== "string" ||
    !/^sub_[a-zA-Z0-9_]+$/u.test(session.subscription) ||
    session.currency !== s.currency ||
    session.amount_total !== s.grossMinor ||
    session.amount_subtotal !== s.subtotalMinor ||
    details?.amount_tax !== s.taxMinor ||
    details.amount_discount !== 0 ||
    details.amount_shipping !== 0 ||
    session.consent?.terms_of_service !== "accepted" ||
    !sameSeal(session.metadata?.contractBinding ?? "", binding.seal)
  )
    throw Error("Signed checkout differs from reviewed contract");
  const completedAt = new Date(event.created * 1000);
  if (!Number.isFinite(completedAt.getTime()) || completedAt.getTime() < Date.parse(s.acceptedAt))
    throw Error("Invalid contract time");
  const line = await input.readLineItem(session.id, AbortSignal.timeout(15000));
  if (
    line.priceId !== s.priceId ||
    line.currency !== s.currency ||
    line.quantity !== 1 ||
    line.interval !== "month" ||
    line.intervalCount !== 1 ||
    line.taxBehavior !== "inclusive" ||
    line.amountTotal !== s.grossMinor
  )
    throw Error("Final Stripe line item differs from reviewed contract");
  // This is a conservative lower bound only; calculate and review statutory period/extension
  // before enabling delayed service. Confirmation and entitlement remain separate.
  const serviceStartNotBefore = new Date(
    completedAt.getTime() + (s.serviceStart === "AFTER_WITHDRAWAL_PERIOD" ? 15 * 86400000 : 0),
  ).toISOString();
  return Object.freeze({
    [proofBrand]: true as const,
    binding,
    sessionId: session.id,
    subscriptionId: session.subscription,
    eventId: event.id,
    digest: createHash("sha256").update(input.raw).digest("hex"),
    liveMode: input.liveMode,
    completedAt: completedAt.toISOString(),
    serviceStartNotBefore,
  });
}
export function isVerifiedContractProof(value: VerifiedContractProof): boolean {
  return value?.[proofBrand] === true;
}
