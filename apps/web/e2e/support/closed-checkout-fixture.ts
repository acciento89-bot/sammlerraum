import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import type { createPrismaClient } from "@sammlerraum/db/create-client";

// Only the guarded offline SDK preload writes this synthetic audit file. No request values,
// credentials, or customer data are recorded; any unexpected provider POST fails the proof.
const providerAudit = "/tmp/sammlerraum-billing-e2e-checkout-attempts.log";

export async function assertNewCheckoutClosed(
  page: Page,
  db: ReturnType<typeof createPrismaClient>,
  ownerId: string,
  locale: "de" | "en",
  origin: string,
) {
  const startUrl = page.url();
  const before = readFileSync(providerAudit, "utf8");
  expect(before).toBe("");
  for (const cadence of ["MONTHLY", "YEARLY"] as const) {
    const offer = page.getByTestId(`billing-offer-${cadence}`);
    await expect(offer.getByRole("button")).toBeDisabled();
    await expect(offer.getByRole("status")).toContainText(
      locale === "de"
        ? "Neue Direktabschlüsse für diesen Tarif sind vorübergehend nicht verfügbar."
        : "New direct purchases of this plan are temporarily unavailable.",
    );
    const input = { locale, cadence, requestKey: randomUUID() };
    const rejected = await page.request.post("/api/v1/billing/checkout", {
      headers: { origin },
      data: input,
    });
    expect(rejected.status()).toBe(503);
    expect(rejected.headers()["cache-control"]).toContain("no-store");
    expect(await rejected.json()).toMatchObject({ error: { code: "BILLING_UNAVAILABLE" } });
    const forged = await page.request.post("/api/v1/billing/checkout", {
      headers: { origin },
      data: { ...input, requestKey: randomUUID(), priceId: "price_forged", amountMinor: 1 },
    });
    expect(forged.status()).toBe(400);
    expect(await forged.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  }
  await expect(page).toHaveURL(startUrl);
  await expect(page.getByTestId("billing-plan")).toHaveText("Free");
  expect(
    await Promise.all([
      db.billingAccount.count({ where: { subjectId: ownerId } }),
      db.billingOperation.count({ where: { subjectId: ownerId } }),
      db.billingSubscription.count({ where: { subjectId: ownerId } }),
      db.consumerContractSnapshot.count({ where: { subjectId: ownerId } }),
    ]),
  ).toEqual([0, 0, 0, 0]);
  expect(readFileSync(providerAudit, "utf8")).toBe(before);
}
