import Stripe from "stripe";
import { verifyContractCheckout, type ContractBinding } from "../consumer-contract-proof";
/** Local synthetic verification fixture; never imported by application runtime. */
export async function syntheticContractProof(
  binding: ContractBinding,
  key: Buffer,
  sessionId: string,
  subscriptionId: string,
) {
  const stripe = new Stripe("sk_test_synthetic_nonnetwork"),
    secret = "whsec_synthetic_contract_proof",
    s = binding.snapshot;
  const payload = JSON.stringify({
    id: "evt_" + sessionId,
    type: "checkout.session.completed",
    created: Math.ceil(Date.parse(s.acceptedAt) / 1000) + 1,
    livemode: false,
    data: {
      object: {
        id: sessionId,
        customer: s.customerId,
        client_reference_id: s.subjectId,
        subscription: subscriptionId,
        mode: "subscription",
        status: "complete",
        payment_status: "paid",
        currency: s.currency,
        amount_subtotal: s.subtotalMinor,
        amount_total: s.grossMinor,
        total_details: { amount_tax: s.taxMinor, amount_discount: 0, amount_shipping: 0 },
        consent: { terms_of_service: "accepted" },
        metadata: { contractBinding: binding.seal },
      },
    },
  });
  return verifyContractCheckout({
    stripe,
    secret,
    key,
    binding,
    expectedSessionId: sessionId,
    liveMode: false,
    raw: Buffer.from(payload),
    signature: stripe.webhooks.generateTestHeaderString({ payload, secret }),
    readLineItem: async () => ({
      priceId: s.priceId,
      currency: s.currency,
      quantity: 1,
      interval: "month",
      intervalCount: 1,
      taxBehavior: "inclusive",
      amountTotal: s.grossMinor,
    }),
  });
}
