import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

const css = readFileSync(
  new URL("../../apps/web/src/app/museum-archive.css", import.meta.url),
  "utf8",
);
const scoped = 'body[data-sammlerraum-theme="museum"]';
test("archive theme rules remain authoritative when optimized bundle loads legacy CSS last", () => {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors = Array.from(clean.matchAll(/(?:^|(?<=[{}]))\s*([^{}]+?)\s*\{/g), (match) =>
    match[1].trim(),
  );
  assert.ok(selectors.length > 100, "Cover all current base and responsive selector blocks");
  for (const selector of selectors.filter((s) => !s.startsWith("@"))) {
    // Commas inside functional pseudo-classes must not split the selector list.
    for (const member of selector.split(/,(?![^()]*\))/)) {
      assert.ok(
        member.trim().startsWith(scoped) || member.trim().startsWith("html:has(> " + scoped + ")"),
        "Unscoped archive selector: " + member,
      );
    }
  }
});
test("mosaic stretches to its actual desktop grid row and keeps a separate mobile height", () => {
  assert.match(css, /\.hub-archive-mosaic\s*\{[^}]*height:\s*auto;/);
  assert.match(css, /\.hub-archive-mosaic\s*\{[^}]*contain:\s*size;/);
  assert.match(
    css,
    /\.hub-archive-mosaic\s*\{[^}]*grid-template-rows:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
  );
});
test("category link has its photograph and fully padded action", () => {
  assert.match(
    css,
    /\.museum-category-shelf li a > span\s*\{[^}]*display:\s*block;[^}]*width:\s*100%/,
  );
  assert.match(
    css,
    /\.museum-category-shelf \.hub-all-categories\s*\{[^}]*padding:\s*10px 18px;[^}]*text-decoration:\s*none;/,
  );
});
test("auth form panel and adjacent account settings have breathing room", () => {
  assert.ok(
    /\.auth-experience \.auth-card\s*\{[^}]*padding:\s*clamp\(18px,\s*3vw,\s*34px\)/.test(css),
  );
  assert.ok(
    /\.account-shell > \.settings-card \+ \.settings-card\s*\{[^}]*margin-block-start:\s*20px/.test(
      css.replace(/\s+/g, " "),
    ),
  );
});
test("studio product cards point to current canonical apps and games categories", () => {
  const links = readFileSync(
    new URL("../../apps/web/src/components/visual/kamilunavo-products.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(links.includes('path: "/products/apps"'));
  assert.ok(links.includes('path: "/products/games"'));
  assert.ok(!links.includes("/products#products") && !links.includes("/products#games"));
});
