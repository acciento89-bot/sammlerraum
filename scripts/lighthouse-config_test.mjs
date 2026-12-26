import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
test("Lighthouse audits only owned loopback marketing paths with all four mandatory thresholds and no public upload", () => {
  const { ci } = require("../lighthouserc.cjs");
  assert.equal(ci.upload.target, "filesystem");
  assert.equal(ci.collect.numberOfRuns, 3);
  assert.deepEqual(
    ci.collect.url.map((value) => new URL(value).pathname),
    ["/de", "/en", "/de/funktionen", "/de/preise", "/de/sammeln/muenzen", "/en/collecting/coins"],
  );
  for (const value of ci.collect.url) {
    const u = new URL(value);
    assert.equal(u.origin, "http://localhost:3017");
    assert.equal(u.search, "");
    assert.equal(u.hash, "");
  }
  for (const [name, min] of [
    ["seo", 0.95],
    ["accessibility", 0.95],
    ["best-practices", 0.95],
    ["performance", 0.85],
  ]) {
    const [level, rule] = ci.assert.assertions["categories:" + name];
    assert.equal(level, "error");
    assert.equal(rule.minScore, min);
  }
  assert.match(ci.collect.startServerCommand, /start-seo-audit[.]mjs/u);
});

import { readFileSync } from "node:fs";
const readCss = (name) =>
  readFileSync(new URL("../apps/web/src/app/" + name, import.meta.url), "utf8");
const museum = readCss("museum-archive.css");
const themeBody = 'body[data-sammlerraum-theme="museum"]';
const themeRoot = "html:has(> " + themeBody + ")";
const declarations = (css, target, property) => {
  const pattern = /([^{}]+)\{([^{}]*)\}/gu;
  let result;
  for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//gu, "").matchAll(pattern)) {
    if (!selectors.split(",").some((selector) => selector.trim() === target)) continue;
    const value = body.match(new RegExp("(?:^|;)\\s*" + property + ":\\s*([^;]+)", "u"));
    if (value) result = value[1].trim();
  }
  return result;
};
const museumDeclaration = (selector, property) => {
  const result = declarations(museum, themeBody + " " + selector, property);
  assert.notEqual(
    result,
    undefined,
    "Missing scoped museum declaration: " + selector + " / " + property,
  );
  return result;
};
const resolveColor = (value) => {
  const token = value?.match(/^var\((--[a-z-]+)\)$/u);
  if (!token) return value;
  const rootValue = declarations(museum, themeRoot, token[1]);
  const bodyValue = declarations(museum, themeBody, token[1]);
  assert.notEqual(rootValue, undefined, "Missing scoped root palette token: " + token[1]);
  assert.equal(bodyValue, rootValue, "Root/body museum palette divergence: " + token[1]);
  return bodyValue;
};
function luminance(color) {
  assert.match(color ?? "", /^#[0-9a-f]{6}$/iu, "Expected explicit six-digit color");
  const values = color
    .slice(1)
    .match(/../gu)
    .map((part) => {
      const channel = parseInt(part, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
test("museum homepage community and privacy note normal text has WCAG AA contrast on its actual surfaces", () => {
  const pairs = [
    [".collector-hub .hub-real-community p", ".collector-hub .hub-real-community"],
    [".collector-hub .hub-side-note", ".collector-hub .hub-side-card"],
  ];
  for (const [selector, surface] of pairs) {
    const foreground = resolveColor(museumDeclaration(selector, "color"));
    const background = resolveColor(museumDeclaration(surface, "background"));
    const sorted = [luminance(foreground), luminance(background)].sort((a, b) => a - b);
    const contrast = (sorted[1] + 0.05) / (sorted[0] + 0.05);
    assert.ok(
      contrast >= 4.5,
      `${selector}: ${foreground} on ${background} = ${contrast.toFixed(2)}:1`,
    );
  }
});

test("actual museum hero and community copy cannot inherit a competing root palette", () => {
  for (const [selector, surface] of [
    [".collector-hub .hub-welcome-copy > p:not(.hub-kicker)", ".collector-hub .hub-welcome"],
    [".collector-hub .hub-real-community p", ".collector-hub .hub-real-community"],
  ]) {
    const token = museumDeclaration(selector, "color");
    assert.equal(token, "var(--museum-copy-muted)", selector);
    for (const name of ["globals.css", "collector-hub.css", "collector-design.css"]) {
      assert.equal(readCss(name).includes("--museum-copy-muted:"), false, name);
    }
    const fg = luminance(resolveColor(token));
    const bg = luminance(resolveColor(museumDeclaration(surface, "background")));
    assert.ok((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) >= 5, selector);
  }
});
test("footer consumer-rights links have standalone, comfortably-sized tap targets", () => {
  assert.equal(museumDeclaration(".consumer-rights-links a", "display"), "inline-flex");
  assert.ok(parseInt(museumDeclaration(".consumer-rights-links a", "min-height"), 10) >= 32);
  assert.ok(parseInt(museumDeclaration(".consumer-rights-links a", "min-width"), 10) >= 24);
});

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
test("failed Lighthouse reporting prints only owned public route and audit IDs", () => {
  const dir = mkdtempSync(join(tmpdir(), "sammlerraum-lighthouse-summary-"));
  try {
    mkdirSync(join(dir, ".lighthouseci"));
    const report = {
      finalDisplayedUrl: "http://localhost:3017/de",
      categories: {
        accessibility: { score: 0.92, auditRefs: [{ id: "color-contrast", weight: 7 }] },
      },
      audits: {
        "color-contrast": {
          id: "color-contrast",
          score: 0,
          details: {
            items: [
              {
                node: { selector: "div.hub-main > p.hub-copy", snippet: "SECRET_SENTINEL" },
                subItems: {
                  items: [
                    {
                      relatedNode: {
                        selector: "section.hub-welcome",
                        explanation: "SECRET_SENTINEL",
                      },
                    },
                  ],
                },
              },
              { node: { selector: 'input[value="SECRET_SENTINEL"]' } },
            ],
          },
        },
      },
    };
    writeFileSync(join(dir, ".lighthouseci/lhr-1.json"), JSON.stringify(report));
    writeFileSync(
      join(dir, ".lighthouseci/lhr-2.json"),
      JSON.stringify({ ...report, finalDisplayedUrl: "https://external.invalid/de" }),
    );
    const run = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./lighthouse-failure-summary.mjs", import.meta.url))],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(run.status, 0);
    assert.equal(
      run.stdout.trim(),
      [
        "Lighthouse /de accessibility=0.92: color-contrast",
        "Lighthouse /de color-contrast selector: div.hub-main > p.hub-copy",
        "Lighthouse /de color-contrast related selector: section.hub-welcome",
      ].join("\n"),
    );
    assert.equal(run.stderr, "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
