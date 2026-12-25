import { expect, it } from "vitest";
import { legalDocument, legalLocaleHref } from "./legal-pages";
it("publishes bilingual terms and withdrawal details with direct public routes", () => {
  for (const locale of ["de", "en"]) {
    const terms = legalDocument(locale, "terms"),
      withdraw = legalDocument(locale, "withdrawal");
    expect(terms?.title).toBeTruthy();
    expect(withdraw?.title).toBeTruthy();
    expect(JSON.stringify(terms)).toContain("contact@kamilunavo.com");
    expect(JSON.stringify(withdraw)).toContain("/consumer-rights/withdraw");
    expect(legalLocaleHref("/legal/de/terms", "en")).toBe("/legal/en/terms");
  }
});
