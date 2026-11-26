// axe-core on every live page (every prerendered page in dist/, plus /nu-exista), at 375 px and 1280 px. All impact levels are recorded.
// The Turnstile iframe (third-party) is excluded, as in tests/e2e/site.spec.ts.
// Run from the repo root: node docs/rezultate/2026-11-26/axe-live.mjs > docs/rezultate/2026-11-26/axe-live.json
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";

const BASE = "https://dealul-teilor-demo.pages.dev";
// The site has no sitemap (noindex), so the page list comes from the build.
const paths = readdirSync("dist", { recursive: true })
  .filter((f) => f.endsWith(".html") && f !== "404.html")
  .map((f) => (f === "index.html" ? "/" : "/" + f.replace(/\.html$/, "")))
  .sort()
  .concat("/nu-exista");
const browser = await chromium.launch();
const out = [];
for (const [label, viewport] of [["375", { width: 375, height: 812 }], ["1280", { width: 1280, height: 800 }]]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const p of paths) {
    await page.goto(BASE + p, { waitUntil: "load" });
    await page.waitForTimeout(1500); // hydration; "networkidle" never comes on /vizionare (Turnstile keeps polling)
    const r = await new AxeBuilder({ page }).exclude('iframe[src*="challenges.cloudflare.com"]').analyze();
    out.push({
      path: p, viewport: label, axe: r.testEngine.version, passes: r.passes.length, incomplete: r.incomplete.map((v) => v.id),
      violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })),
    });
  }
  await context.close();
}
await browser.close();
console.log(JSON.stringify({ date: new Date().toISOString(), pages: out }, null, 2));
