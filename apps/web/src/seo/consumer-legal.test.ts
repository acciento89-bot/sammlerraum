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

it("uses the approved click-to-call business line on the imprint, withdrawal and terms without exposing the old number", () => {
  for (const locale of ["de", "en"] as const)
    for (const kind of ["imprint", "terms", "withdrawal"]) {
      const doc = legalDocument(locale, kind);
      const links = doc?.sections.flatMap((s) => s.links ?? []);
      expect(links?.filter((link) => link.href.startsWith("tel:"))).toEqual([
        {
          label: (locale === "de" ? "Telefon: " : "Phone: ") + "+49 211 97533316",
          href: "tel:+4921197533316",
        },
      ]);
      const visiblePhoneLike = JSON.stringify(doc).match(/(?:\+|00)\s*\d[\d ()./-]{6,}\d/gu) ?? [];
      expect(visiblePhoneLike.every((value) => value.replace(/\D/gu, "") === "4921197533316")).toBe(
        true,
      );

      expect(JSON.stringify(doc)).toContain("contact@kamilunavo.com");
    }
});

it("discloses Sona in privacy without replacing the human DSA and consumer contact paths", () => {
  for (const locale of ["de", "en"] as const) {
    const privacy = legalDocument(locale, "privacy")!;
    const phone = privacy.sections.find((s) => s.id === "phone-ai");
    const links = privacy.sections.flatMap((s) => s.links ?? []);
    expect(links.filter((l) => l.href.startsWith("tel:")).map((l) => l.href)).toEqual([
      "tel:+4921197533316",
    ]);
    expect(phone).toBeDefined();
    const text = JSON.stringify(phone);
    expect(text).toContain("sipgate GmbH");
    expect(text).toMatch(/Transkript|transcript/iu);
    expect(text).toMatch(/Zusammenfassung|summary/iu);
    expect(text).toContain("contact@kamilunavo.com");
    expect(text).toContain("https://sona.sipgate.de/unterauftragnehmer/");
    expect(text).toContain("https://sona.sipgate.de/dsgvo-ki-telefonie/");
    expect(text).not.toMatch(/keine (?:Aufzeichnung|Speicherung)|no (?:recording|storage)/iu);
    const platform = legalDocument(locale, "platform")!;
    const dsa = platform.sections.find((s) => s.id === "contact-point");
    expect(dsa?.links).toEqual([
      { label: "contact@kamilunavo.com", href: "mailto:contact@kamilunavo.com" },
    ]);
    expect(JSON.stringify(dsa)).toMatch(/Menschen|people/iu);
  }
});
