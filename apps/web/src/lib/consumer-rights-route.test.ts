import { expect, it, vi } from "vitest";
import { createConsumerRightsPost } from "./consumer-rights-route";
import { consumerCheckoutAvailable } from "@sammlerraum/config/consumer-rights";
import { createBillingRouteHandlers } from "./billing-routes";
const base = {
  requestKey: "0c29b89f-3bda-48ea-bd11-6be5ac9806a3",
  locale: "de",
  kind: "CANCEL",
  name: "Test Nutzer",
  contract: "Sammlerraum Premium account demo",
  email: "fixture@example.test",
  cancellationType: "ORDINARY",
  reason: "",
  desiredEnd: "",
};
const post = (body: unknown, origin = "https://example.test") =>
  new Request("https://example.test/api/v1/consumer-rights", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
it("accepts an unauthenticated cancellation with server receipt and validates inputs before persistence", async () => {
  const submit = vi.fn(async () => ({
    id: base.requestKey,
    receivedAt: "2026-12-25T10:00:00.000Z",
    receipt: "durable declaration",
  }));
  const handler = createConsumerRightsPost({ appOrigin: "https://example.test", submit });
  expect((await handler(post(base, "https://other.example"))).status).toBe(403);
  expect((await handler(post({ ...base, kind: "OTHER" }))).status).toBe(400);
  expect((await handler(post({ ...base, cancellationType: "EXTRAORDINARY" }))).status).toBe(400);
  expect(
    (await handler(post({ ...base, email: "abc@example.test\r\nBcc: other@example.test" }))).status,
  ).toBe(400);
  expect(submit).not.toHaveBeenCalled();
  const response = await handler(post(base));
  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toMatchObject({ receipt: "durable declaration" });
  expect(submit).toHaveBeenCalledTimes(1);
});
it("permits withdrawal without a reason or login", async () => {
  const submit = vi.fn(async () => ({
    id: base.requestKey,
    receivedAt: "2026-12-25T10:00:00.000Z",
    receipt: "withdrawal",
  }));
  const handler = createConsumerRightsPost({ appOrigin: "https://example.test", submit });
  expect(
    (
      await handler(
        post({
          requestKey: base.requestKey,
          locale: "en",
          kind: "WITHDRAW",
          name: "Test",
          contract: "Order",
          email: "fixture@example.test",
        }),
      )
    ).status,
  ).toBe(201);
  expect(submit).toHaveBeenCalledTimes(1);
});
it("fail-closed gates new direct checkout without affecting existing portal actions", async () => {
  const config = {
    CONSUMER_RIGHTS_DELIVERY_READY: "true",
    CONSUMER_TERMS_REVIEWED: "true",
    CONSUMER_BUSINESS_PHONE: "+492111234567",
    CONSUMER_OPERATOR_EMAIL: "operator@example.test",
  };
  expect(consumerCheckoutAvailable({}, "MONTHLY")).toBe(false);
  expect(consumerCheckoutAvailable(config, "MONTHLY")).toBe(false);
  expect(consumerCheckoutAvailable(config, "YEARLY")).toBe(false);
  const checkout = vi.fn(async () => ({ url: "fake" })),
    portal = vi.fn(async () => ({ url: "portal" }));
  const handlers = createBillingRouteHandlers({
    appOrigin: "https://example.test",
    getSession: async () => ({ user: { id: "owner" } }),
    getService: () => ({ checkout, portal }),
    allowCheckout: () => false,
  });
  expect(
    (
      await handlers.CHECKOUT(
        post({ requestKey: base.requestKey, locale: "de", cadence: "MONTHLY" }),
      )
    ).status,
  ).toBe(503);
  expect(checkout).not.toHaveBeenCalled();
  expect((await handlers.PORTAL(post({ requestKey: base.requestKey, locale: "de" }))).status).toBe(
    200,
  );
  expect(portal).toHaveBeenCalledTimes(1);
});
