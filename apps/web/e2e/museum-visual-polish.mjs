import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.VISUAL_ORIGIN || "http://127.0.0.1:3018";
const output = process.env.VISUAL_OUTPUT;
if (!output) throw new Error("Specify a private QA output directory");
const widths = [
  [1860, 939],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 720],
];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const results = [];
const failures = [];
const routeResults = [];
const isLoopback =
  new URL(origin).hostname === "127.0.0.1" || new URL(origin).hostname === "localhost";
async function checkShared(page, expectedLocale, label, width) {
  const values = await page.evaluate(() => {
    const css = (selector, property) =>
      getComputedStyle(document.querySelector(selector))[property];
    const rect = (selector) => {
      const b = document.querySelector(selector)?.getBoundingClientRect();
      return b
        ? {
            left: b.left,
            right: b.right,
            top: b.top,
            bottom: b.bottom,
            width: b.width,
            height: b.height,
          }
        : null;
    };
    return {
      lang: document.documentElement.lang,
      brandColor: css(".brand strong", "color"),
      brandBG: css(".brand", "backgroundColor"),
      header: css(".collector-platform-header", "backgroundColor"),
      paper: css("body", "backgroundColor"),
      footer: css(".site-footer", "fontSize"),
      consumerTargets: [...document.querySelectorAll(".site-footer .consumer-rights-links a")].map(
        (link) => {
          const bounds = link.getBoundingClientRect();
          return {
            display: getComputedStyle(link).display,
            width: bounds.width,
            height: bounds.height,
          };
        },
      ),
      account: rect(".header-account"),
      accountText: rect(".header-account span"),
      register: rect(".museum-register"),
      authPadding: document.querySelector(".auth-experience .auth-card")
        ? css(".auth-experience .auth-card", "paddingLeft")
        : null,
      authFont: document.querySelector(".auth-experience .auth-card h1")
        ? css(".auth-experience .auth-card h1", "fontFamily")
        : null,
      scrollWidth: document.documentElement.scrollWidth,
      viewport: innerWidth,
      nav: document.querySelector(".museum-public-navigation")
        ? css(".museum-public-navigation", "display")
        : null,
    };
  });
  const errors = [];
  if (
    values.lang !== expectedLocale ||
    values.brandColor !== "rgb(48, 39, 31)" ||
    values.brandBG !== "rgba(0, 0, 0, 0)" ||
    values.header !== "rgb(255, 252, 246)" ||
    values.paper !== "rgb(247, 241, 229)" ||
    values.footer !== "13px"
  )
    errors.push("shared palette/locale/footer");
  if (
    values.accountText &&
    (values.accountText.left < values.account.left - 1 ||
      values.accountText.right > values.account.right + 1)
  )
    errors.push("account label clipping");
  if (
    values.register &&
    values.account.right > values.register.left + 1 &&
    values.account.top < values.register.bottom &&
    values.account.bottom > values.register.top
  )
    errors.push("account/register overlap");
  if (
    values.authPadding !== null &&
    (parseFloat(values.authPadding) < 18 || !values.authFont.includes("Georgia"))
  )
    errors.push("auth card presentation");
  if (
    values.consumerTargets.length !== 3 ||
    values.consumerTargets.some(
      (target) =>
        !["inline-flex", "flex"].includes(target.display) ||
        target.height < 32 ||
        target.width < 24,
    )
  )
    errors.push("footer consumer-rights tap targets");
  if (values.scrollWidth > values.viewport + 1) errors.push("document overflow");
  if (values.nav !== null && values.nav !== "flex") errors.push("public navigation layout");
  routeResults.push({ label, expectedLocale, width, values, errors });
  if (errors.length) failures.push(label + " " + width + ": " + errors.join(", "));
}
let syntheticStorage;
if (process.env.VISUAL_FIXTURE_EMAIL || process.env.VISUAL_FIXTURE_PASSWORD) {
  if (
    !isLoopback ||
    !process.env.VISUAL_FIXTURE_EMAIL?.endsWith("@example.invalid") ||
    !process.env.VISUAL_FIXTURE_PASSWORD
  )
    throw new Error("Synthetic auth only on loopback with reserved example.invalid address");
  const fixture = await browser.newContext();
  try {
    const signIn = await fixture.request.post(origin + "/api/auth/sign-in/email", {
      headers: { origin, "x-forwarded-for": "198.18.6.10" },
      data: {
        email: process.env.VISUAL_FIXTURE_EMAIL,
        password: process.env.VISUAL_FIXTURE_PASSWORD,
      },
    });
    assert.equal(signIn.status(), 200, "synthetic fixture login");
    syntheticStorage = await fixture.storageState();
  } finally {
    await fixture.close();
  }
}
try {
  for (const locale of ["de", "en"])
    for (const [width, height] of widths) {
      const page = await browser.newPage({ viewport: { width, height }, locale });
      try {
        // No third-party requests; only exact requested origin.
        await page.route("**/*", (route) =>
          new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
        );
        const response = await page.goto(origin + "/" + locale, {
          waitUntil: "networkidle",
          timeout: 35000,
        });
        assert.equal(response.status(), 200);
        if (isLoopback) {
          assert.equal(
            await page.locator('a[href="https://kamilunavo.com/products/apps"]').count(),
            1,
          );
          assert.equal(
            await page.locator('a[href="https://kamilunavo.com/products/games"]').count(),
            1,
          );
          assert.equal(
            await page.locator('a[href="https://kamilunavo.com/products#products"]').count(),
            0,
          );
          assert.equal(
            await page.locator('a[href="https://kamilunavo.com/products#games"]').count(),
            0,
          );
        }
        await page.locator(".hub-archive-mosaic").scrollIntoViewIfNeeded();
        await page
          .locator(".hub-archive-mosaic img")
          .evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
        await page.locator(".museum-category-shelf").scrollIntoViewIfNeeded();
        await page
          .locator(".museum-category-shelf img")
          .evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
        await page.evaluate(() => window.scrollTo(0, 0));
        const metrics = await page.evaluate(() => {
          const r = (s) => {
            const el = document.querySelector(s),
              b = el.getBoundingClientRect();
            return {
              left: b.left,
              right: b.right,
              top: b.top,
              bottom: b.bottom,
              width: b.width,
              height: b.height,
              scroll: el.scrollWidth,
              client: el.clientWidth,
            };
          };
          const st = (s, p) => getComputedStyle(document.querySelector(s))[p];
          const luminance = (value) => {
            const match = value.match(
              /^rgb\(\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)\s*\)$/u,
            );
            if (!match) throw new Error("Opaque RGB required for contrast measurement: " + value);
            const rgb = match.slice(1).map((part) => {
              const c = Number(part) / 255;
              return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });
            return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
          };
          const contrast = (text, surface) => {
            const foreground = st(text, "color");
            const background = st(surface, "backgroundColor");
            const [low, high] = [luminance(foreground), luminance(background)].sort(
              (a, b) => a - b,
            );
            return { foreground, background, ratio: (high + 0.05) / (low + 0.05) };
          };
          return {
            contrastHero: contrast(".hub-welcome-copy > p:not(.hub-kicker)", ".hub-welcome"),
            contrastCommunity: contrast(".hub-real-community p", ".hub-real-community"),
            contrastPrivacy: contrast(".hub-side-note", ".hub-side-card:has(.hub-side-note)"),
            consumerTargets: [
              ...document.querySelectorAll(".site-footer .consumer-rights-links a"),
            ].map((link) => {
              const bounds = link.getBoundingClientRect();
              return {
                display: getComputedStyle(link).display,
                width: bounds.width,
                height: bounds.height,
              };
            }),
            brand: r(".collector-platform-header .brand"),
            account: r(".header-account"),
            accountText: r(".header-account span"),
            reg: r(".museum-register"),
            hero: r(".hub-welcome"),
            mosaic: r(".hub-archive-mosaic"),
            picture: r(".museum-category-shelf li a>span"),
            card: r(".museum-category-shelf li a"),
            cta: r(".hub-all-categories"),
            brandBG: st(".brand", "backgroundColor"),
            brandColor: st(".brand strong", "color"),
            brandFont: st(".brand strong", "fontFamily"),
            surface: st(".collector-platform-header", "backgroundColor"),
            nav: st(".hub-sidebar nav", "display"),
            navDirection: st(".hub-sidebar nav", "flexDirection"),
            searchRadius: st(".hub-search", "borderTopLeftRadius"),
            ctaDecoration: st(".hub-all-categories", "textDecorationLine"),
            ctaPadding: st(".hub-all-categories", "paddingLeft"),
            paper: st("body", "backgroundColor"),
            scrollWidth: document.documentElement.scrollWidth,
            viewport: innerWidth,
            images: [
              ...document.querySelectorAll(".museum-category-shelf img, .hub-archive-mosaic img"),
            ].every((i) => i.complete && i.naturalWidth > 0),
          };
        });
        await page.screenshot({
          path: output + "/" + locale + "-" + width + ".png",
          fullPage: true,
          animations: "disabled",
        });
        if (width === 1860 || width === 390 || width === 320)
          await page.screenshot({
            path: output + "/" + locale + "-" + width + "-viewport.png",
            fullPage: false,
            animations: "disabled",
          });
        const bad = [];
        if (metrics.brandBG !== "rgba(0, 0, 0, 0)") bad.push("brand background");
        if (metrics.brandColor !== "rgb(48, 39, 31)") bad.push("brand palette");
        if (metrics.surface !== "rgb(255, 252, 246)") bad.push("header palette");
        if (metrics.paper !== "rgb(247, 241, 229)") bad.push("paper palette");
        if (
          metrics.accountText.left < metrics.account.left ||
          metrics.accountText.right > metrics.account.right + 1 ||
          (metrics.account.right > metrics.reg.left + 1 &&
            metrics.account.top < metrics.reg.bottom &&
            metrics.account.bottom > metrics.reg.top)
        )
          bad.push("account clipping/overlap");
        if (Math.abs(metrics.hero.bottom - metrics.mosaic.bottom) > 3)
          bad.push("mosaic bottom gap");
        if (
          metrics.picture.width < metrics.card.width * 0.9 ||
          metrics.picture.height < metrics.card.width * 0.55
        )
          bad.push("tiny category images");
        if (
          metrics.ctaDecoration !== "none" ||
          parseFloat(metrics.ctaPadding) < 12 ||
          metrics.cta.height < 44
        )
          bad.push("categories CTA");
        if (metrics.nav !== "flex" || metrics.navDirection !== "row") bad.push("horizontal nav");
        if (metrics.searchRadius !== "5px") bad.push("search capsule");
        if (metrics.scrollWidth > metrics.viewport + 1) bad.push("document overflow");
        if (!metrics.images) bad.push("images not loaded");
        if (
          metrics.contrastHero.ratio < 5 ||
          metrics.contrastCommunity.ratio < 5 ||
          metrics.contrastPrivacy.ratio < 4.5
        )
          bad.push("computed WCAG contrast");
        if (
          metrics.consumerTargets.length !== 3 ||
          metrics.consumerTargets.some(
            (target) =>
              !["inline-flex", "flex"].includes(target.display) ||
              target.height < 32 ||
              target.width < 24,
          )
        )
          bad.push("footer consumer-rights tap targets");
        results.push({ locale, width, ...metrics, bad });
        if (bad.length) failures.push(locale + " " + width + ": " + bad.join(", "));
        if (isLoopback) {
          const feature = locale === "de" ? "funktionen" : "features",
            pricing = locale === "de" ? "preise" : "pricing";
          // Exercise real client-side navigation; no login/registration/consumer form submission.
          await page.locator(".hub-archive-secondary").click();
          await page.waitForURL(origin + "/" + locale + "/" + feature);
          await checkShared(page, locale, locale + "-features-client", width);
          await page
            .locator(".museum-public-navigation a[href='" + "/" + locale + "/" + pricing + "']")
            .click();
          await page.waitForURL(origin + "/" + locale + "/" + pricing);
          await checkShared(page, locale, locale + "-pricing-client", width);
          for (const [label, path] of [
            ["login", "/" + locale + "/login"],
            ["register", "/" + locale + "/register"],
            ["privacy", "/legal/" + locale + "/privacy"],
            ["imprint", "/legal/" + locale + "/imprint"],
            ["terms", "/legal/" + locale + "/terms"],
            ["withdrawal", "/legal/" + locale + "/withdrawal"],
            ["moderation", "/legal/" + locale + "/platform"],
            ["cancel", "/" + locale + "/consumer-rights/cancel"],
            ["withdraw", "/" + locale + "/consumer-rights/withdraw"],
            ["report", "/" + locale + "/report-illegal-content"],
          ]) {
            const response = await page.goto(origin + path, {
              waitUntil: "domcontentloaded",
              timeout: 15000,
            });
            assert.equal(response.status(), 200, path);
            await page.locator(".site-footer").waitFor();
            await checkShared(page, locale, locale + "-" + label, width);
            if (width === 1860 || width === 390)
              if (["login", "register", "privacy"].includes(label))
                await page.screenshot({
                  path: output + "/" + locale + "-" + label + "-" + width + ".png",
                  fullPage: false,
                  animations: "disabled",
                });
          }
        }
      } catch (e) {
        failures.push(locale + " " + width + ": " + e.message);
      } finally {
        await page.close();
      }
      if (syntheticStorage) {
        const authenticated = await browser.newPage({
          viewport: { width, height },
          locale,
          storageState: syntheticStorage,
        });
        try {
          await authenticated.route("**/*", (route) =>
            new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
          );
          for (const [label, path] of [
            ["profile", "account/profile"],
            ["dashboard", "dashboard"],
            ["collections", "collections"],
            ["community", "community"],
            ["security", "account/security"],
          ]) {
            const response = await authenticated.goto(origin + "/" + locale + "/" + path, {
              waitUntil: "domcontentloaded",
              timeout: 20000,
            });
            assert.equal(response.status(), 200, label);
            await authenticated.locator(".workspace-layout").waitFor();
            await checkShared(authenticated, locale, locale + "-authenticated-" + label, width);
            const details = await authenticated.evaluate(() => {
              const a = document.querySelector(".collector-platform-header"),
                g = document.querySelector(
                  ".workspace-main .account-shell > .settings-card + .settings-card",
                );
              const cards = g
                ? [g.previousElementSibling.getBoundingClientRect(), g.getBoundingClientRect()]
                : null;
              return {
                workspace: a.classList.contains("workspace-header"),
                register: !!document.querySelector(".museum-register"),
                gap: cards ? cards[1].top - cards[0].bottom : null,
                sidebar: document.querySelector(".workspace-sidebar")
                  ? getComputedStyle(document.querySelector(".workspace-sidebar")).backgroundColor
                  : null,
              };
            });
            assert.ok(details.workspace && !details.register, "protected header state");
            if (label === "profile") {
              assert.ok(details.gap >= 19, "settings cards separate");
            }
            if (width === 1860 || width === 390)
              if (["profile", "dashboard"].includes(label))
                await authenticated.screenshot({
                  path: output + "/" + locale + "-authenticated-" + label + "-" + width + ".png",
                  fullPage: false,
                  animations: "disabled",
                });
          }
        } catch (e) {
          failures.push(locale + " " + width + " synthetic auth: " + e.message);
        } finally {
          await authenticated.close();
        }
      }
    }
} finally {
  await browser.close();
  await writeFile(
    output + "/metrics.json",
    JSON.stringify({ results, routeResults, failures }, null, 2),
  );
}
console.log(failures.join("\n") || "All museum visual assertions passed.");
if (failures.length) process.exitCode = 1;
