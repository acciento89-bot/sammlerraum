import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Audit logs may include source text/markup. Emit only closed public route names,
// category scores and audit IDs, never report details or selector/node excerpts.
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
  }
}
