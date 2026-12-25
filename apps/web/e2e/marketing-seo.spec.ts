import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import de from "../messages/de.json" with { type: "json" };
import en from "../messages/en.json" with { type: "json" };
import { PUBLIC_MARKETING_PAGES } from "../src/seo/public-pages";
const enabled = process.env.RUN_MARKETING_E2E === "1";
const runtimeOrigin = "https://runtime-seo.example.test";
for (const locale of ["de", "en"] as const) {
  test(`${locale}: canonical marketing pages and legacy alias through real production rendering`, async ({
    page,
  }, info) => {
    test.skip(!enabled, "Dedicated read-only compiled marketing fixture");
    const copy = locale === "de" ? de : en;
    // Metadata must not trigger external image/provider requests while its later image stage is pending.
    await page.route(runtimeOrigin + "/**", (route) => route.abort("blockedbyclient"));
    for (const key of ["home", "features", "pricing"] as const) {
      await page.goto(PUBLIC_MARKETING_PAGES[key][locale]);
      await expect(page).toHaveTitle(copy.SEO[key].title);
      const heading =
        key === "home"
          ? copy.CollectorHub.title
          : key === "features"
            ? copy.SEO.featuresTitle
            : copy.Billing.pricingTitle;
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(
        page.getByRole("heading", { level: 1, name: heading, exact: true }),
      ).toBeVisible();
      if (key === "home")
        await expect(page.getByRole("region", { name: heading, exact: true })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        runtimeOrigin + PUBLIC_MARKETING_PAGES[key][locale],
      );
      for (const [lang, path] of [
        ["de-DE", PUBLIC_MARKETING_PAGES[key].de],
        ["en", PUBLIC_MARKETING_PAGES[key].en],
        ["x-default", PUBLIC_MARKETING_PAGES[key].de],
      ])
        await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveAttribute(
          "href",
          runtimeOrigin + path,
        );
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /^index, follow$/u,
      );
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        "content",
        runtimeOrigin + PUBLIC_MARKETING_PAGES[key][locale],
      );
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        "content",
        "summary_large_image",
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const folder = resolve("../../.superpowers/sdd/2026-09-19-14-seo-search-console/screenshots");
      await mkdir(folder, { recursive: true });
      await page.screenshot({
        path: resolve(folder, `task1-${locale}-${info.project.name}-${key}.png`),
        fullPage: true,
      });
    }
    const other = locale === "de" ? "en" : "de";
    await page
      .getByRole("navigation", { name: copy.Shell.language })
      .getByRole("link", {
        name: locale === "de" ? copy.Shell.english : copy.Shell.german,
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(new RegExp(PUBLIC_MARKETING_PAGES.pricing[other] + "$"));
    if (locale === "de") {
      await page.goto("/de/pricing");
      await expect(
        page.getByRole("heading", { level: 1, name: de.Billing.pricingTitle }),
      ).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /^noindex, follow$/u,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        runtimeOrigin + "/de/preise",
      );
    }
    await page.goto(`/${locale}/login`);
    await expect(
      page.getByRole("heading", { level: 1, name: copy.Auth.loginTitle, exact: true }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /^noindex, nofollow$/u,
    );
  });
}

test("German coin page previews an Excel import before registration", async ({ page }) => {
  test.skip(!enabled, "Dedicated read-only compiled marketing fixture");
  await page.goto("/de/sammeln/muenzen");
  const section = page.getByRole("region", { name: "Münzsammlung aus Excel übernehmen" });
  await expect(section).toBeVisible();
  const preview = section.getByRole("table", { name: "Beispielvorschau: 3 Einträge, 4 Münzen" });
  await expect(preview.getByRole("row")).toHaveCount(4);
  await expect(preview.getByRole("columnheader", { name: "Name in Excel → Titel" })).toBeVisible();
  await expect(preview.getByRole("columnheader", { name: "Anzahl → Menge" })).toBeVisible();
  await expect(preview.locator("tbody tr td:last-child")).toHaveText(["2", "1", "1"]);
  await expect(page.getByRole("link", { name: de.Categories.create })).toHaveAttribute(
    "href",
    "/de/register",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/de/sammeln/briefmarken");
  await expect(section).toHaveCount(0);
  await page.goto("/en/collecting/coins");
  await expect(section).toHaveCount(0);
});
