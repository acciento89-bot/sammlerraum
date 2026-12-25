import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { createContractBinding, verifyContractCheckout } from "./consumer-contract-proof";
const stripe = new Stripe("sk_test_synthetic_nonnetwork");
const secret = "whsec_synthetic_contract_proof",
  key = Buffer.alloc(32, 9);
const input = {
  operationId: "edc85de0-7991-44d0-986e-e42d30ebdf45",
  subjectId: "synthetic-user",
  customerId: "cus_fixture",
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
  acceptedAt: "2026-12-25T10:00:00.000Z",
};
function event(binding: string, overrides: Record<string, unknown> = {}) {
  const payload = JSON.stringify({
    id: "evt_fixture",
    type: "checkout.session.completed",
    created: Math.floor(Date.parse(input.acceptedAt) / 1000) + 60,
    livemode: false,
    data: {
      object: {
        id: "cs_fixture",
        customer: "cus_fixture",
        client_reference_id: "synthetic-user",
        subscription: "sub_fixture",
        mode: "subscription",
        status: "complete",
        payment_status: "paid",
        currency: "eur",
        amount_subtotal: 499,
        amount_total: 499,
        total_details: { amount_tax: 80, amount_discount: 0, amount_shipping: 0 },
        consent: { terms_of_service: "accepted" },
        metadata: { contractBinding: binding },
        ...overrides,
      },
    },
  });
  return {
    raw: Buffer.from(payload),
    signature: stripe.webhooks.generateTestHeaderString({ payload, secret }),
  };
}
describe("consumer contract proof", () => {
  it("binds exact legal text, price and express early-performance choice", () => {
    const binding = createContractBinding(input, key);
    expect(binding.seal).toMatch(/^[a-f0-9]{64}$/);
    expect(
      createContractBinding({ ...input, terms: "Different terms in fixture revision." }, key).seal,
    ).not.toBe(binding.seal);
    expect(() => createContractBinding({ ...input, cadence: "YEARLY" }, key)).toThrow();
    expect(() =>
      createContractBinding({ ...input, earlyPerformanceRequest: false }, key),
    ).toThrow();
  });
  it("accepts only signed matching paid checkout + authoritative exact recurring line item", async () => {
    const binding = createContractBinding(input, key),
      verify = (
        proof = event(binding.seal),
        line = {
          priceId: "price_fixture",
          currency: "eur",
          quantity: 1,
          interval: "month",
          intervalCount: 1,
          taxBehavior: "inclusive",
          amountTotal: 499,
        },
      ) =>
        verifyContractCheckout({
          stripe,
          secret,
          key,
          binding,
          expectedSessionId: "cs_fixture",
          liveMode: false,
          ...proof,
          readLineItem: async () => line,
        });
    const result = await verify();
    expect(result.sessionId).toBe("cs_fixture");
    expect(result.subscriptionId).toBe("sub_fixture");
    for (const override of [
      { amount_total: 500 },
      { consent: { terms_of_service: "not_accepted" } },
      { customer: "cus_wrong" },
      { payment_status: "unpaid" },
      { metadata: { contractBinding: "0".repeat(64) } },
    ])
      await expect(verify(event(binding.seal, override))).rejects.toThrow();
    await expect(verify({ ...event(binding.seal), signature: "invalid" })).rejects.toThrow();
    await expect(
      verify(event(binding.seal), {
        priceId: "price_wrong",
        currency: "eur",
        quantity: 1,
        interval: "month",
        intervalCount: 1,
        taxBehavior: "inclusive",
        amountTotal: 499,
      }),
    ).rejects.toThrow();
  });
});
