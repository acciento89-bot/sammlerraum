import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
for (const p of ["[locale]/layout.tsx", "share/layout.tsx", "l/[token]/layout.tsx"]) {
  test(`archive theme on ${p}`, () => {
    const src = read(`apps/web/src/app/${p}`);
    assert.match(src, /museum-archive\.css/);
    assert.match(src, /data-sammlerraum-theme="museum"/);
  });
}
test("homepage displays catagories before editorial and real category links", () => {
  const src = read("apps/web/src/components/visual/public-collector-hub.tsx");
  assert.match(src, /hub-archive-mosaic/);
  assert.ok(src.indexOf("hub-category-card") < src.indexOf("hub-feed-panel"));
  assert.match(src, /categoryPath\(locale, page\[locale\]\.slug\)/);
  assert.match(src, /#category-links-heading/);
  assert.match(src, /PUBLIC_MARKETING_PAGES\.pricing\[locale\]/);
});
test("shared public navigation retains collection, community and commerce-free browse", () => {
  const src = read("apps/web/src/components/visual/site-header.tsx");
  assert.match(src, /museum-public-navigation/);
  for (const path of [
    "collections",
    "community",
    "wishlist",
    "catalog",
    "search",
    "notifications",
    "login",
    "register",
  ])
    assert.ok(src.includes(path), path);
});
test("responsive theme styles home, private workflow and public legal surface", () => {
  const css = read("apps/web/src/app/museum-archive.css");
  for (const selector of [
    ".hub-archive-mosaic",
    ".hub-category-card",
    ".workspace-sidebar",
    ".auth-card",
    ".marketing-card",
    ".billing-shell",
    ".shared-shell",
    ".museum-public-navigation",
  ])
    assert.ok(css.includes(selector), selector);
  assert.match(css, /@media\s*\(max-width:\s*680px\)/);
  assert.match(css, /repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
});
test("standalone landing, consent and admin modules use archive palette", () => {
  for (const p of [
    "apps/web/src/components/marketing/collector-entry.module.css",
    "apps/web/src/components/marketing/acquisition.module.css",
    "apps/web/src/app/[locale]/(app)/admin/page.module.css",
  ]) {
    const css = read(p);
    assert.match(css, /var\(--museum-brass\)/, p);
    assert.doesNotMatch(css, /#(?:17263c|17243c|142137|35496b)/i, p);
  }
});
test("mobile header separates brand, search, language, and account rows", () => {
  const src = read("apps/web/src/components/visual/site-header.tsx");
  const css = read("apps/web/src/app/museum-archive.css");
  assert.match(src, /museum-header-locale/);
  assert.match(css, /grid-template-areas:\s*"brand search locale"\s*"tools tools tools"/);
  assert.match(css, /grid-area:\s*tools/);
  assert.match(css, /grid-area:\s*locale/);
});
