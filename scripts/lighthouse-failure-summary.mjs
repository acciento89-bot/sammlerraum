import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Full audit reports may include markup/text. Emit only closed public paths, scores,
// audit IDs and simple structural selectors for these two accessibility checks.
// Never emit snippets, labels, attributes, explanation text, URLs or arbitrary audit fields.
const publicPaths = new Set([
  "/de",
  "/en",
  "/de/funktionen",
  "/de/preise",
  "/de/sammeln/muenzen",
  "/en/collecting/coins",
]);
const thresholds = {
  seo: 0.95,
  accessibility: 0.95,
  "best-practices": 0.95,
  performance: 0.85,
};
const diagnosticAudits = new Set(["color-contrast", "target-size"]);
function safeSelector(node) {
  const selector = node?.selector;
  if (typeof selector !== "string" || selector.length > 200) return null;
  // Simple tag, class and ID chains, plus numeric positional pseudo-classes; no attribute
  // selectors, quoted values, text, control characters or unrestricted pseudo-class arguments.
  const part =
    /^(?:[a-z][a-z0-9-]*)?(?:[.#][a-z0-9_-]+|:nth-(?:child|of-type)\([1-9][0-9]{0,2}\))*$/iu;
  const tokens = selector.split(/\s+>\s+|\s+/u);
  return tokens.length <= 12 && tokens.every((token) => token.length > 0 && part.test(token))
    ? selector
    : null;
}
function printSelectors(path, audit) {
  const seen = new Set();
  for (const item of (audit.details?.items ?? []).slice(0, 30)) {
    const candidates = [
      ["selector", item.node],
      ...(item.subItems?.items ?? [])
        .slice(0, 10)
        .map((sub) => ["related selector", sub.relatedNode]),
    ];
    for (const [label, node] of candidates) {
      const selector = safeSelector(node);
      const key = label + ": " + selector;
      if (!selector || seen.has(key)) continue;
      seen.add(key);
      console.log(`Lighthouse ${path} ${audit.id} ${label}: ${selector}`);
    }
  }
}
const dir = resolve(".lighthouseci");
for (const name of readdirSync(dir).filter((file) => /^lhr-[a-zA-Z0-9_-]+\.json$/u.test(file))) {
  const report = JSON.parse(readFileSync(resolve(dir, name), "utf8"));
  const url = new URL(report.finalDisplayedUrl || report.finalUrl || report.requestedUrl);
  if (
    url.origin !== "http://localhost:3017" ||
    !publicPaths.has(url.pathname) ||
    url.search ||
    url.hash
  )
    continue;
  for (const [category, minimum] of Object.entries(thresholds)) {
    const result = report.categories?.[category];
    if (typeof result?.score !== "number" || result.score >= minimum) continue;
    const failed = (result.auditRefs ?? [])
      .filter(({ id, weight }) => weight > 0 && /^[a-z0-9-]+$/u.test(id))
      .map(({ id }) => report.audits?.[id])
      .filter((audit) => typeof audit?.score === "number" && audit.score < 1)
      .map((audit) => audit.id)
      .filter((id) => /^[a-z0-9-]+$/u.test(id));
    console.log(`Lighthouse ${url.pathname} ${category}=${result.score}: ${failed.join(", ")}`);
    for (const id of failed) {
      if (diagnosticAudits.has(id)) printSelectors(url.pathname, report.audits[id]);
    }
  }
}
