import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Loads a page and waits for hydration (AppRoutes sets data-hydrated on <html>). */
export async function open(page: Page, url: string) {
  const res = await page.goto(url);
  await expect(page.locator("html[data-hydrated=true]")).toBeAttached();
  return res;
}

/** axe with WCAG 2.1 A/AA rules; any violation of any impact fails. Turnstile's iframe is Cloudflare's, not ours. */
export async function expectNoAxeViolations(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .exclude('iframe[src*="challenges.cloudflare.com"]')
    .analyze();
  expect(
    r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
    "accessibility violations of any impact",
  ).toEqual([]);
}

/** Presses Tab (up to `max` times) until `target` has focus: proves it can be reached by keyboard. */
export async function tabTo(page: Page, target: Locator, max = 150) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error(`could not reach ${target} with Tab in ${max} presses`);
}

const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
export const kv = (...args: string[]) =>
  execFileSync(WRANGLER, ["kv", "key", ...args, "--binding", "VIZIONARI", "--local"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
export const kvKeys = (prefix = "vizionare:") => (JSON.parse(kv("list", "--prefix", prefix).toString()) as { name: string }[]).map((k) => k.name);

// Node needs an import attribute for JSON modules, which Playwright's loader doesn't add, so read the file directly.
type Apt = { id: string; status: "liber" | "rezervat" | "vandut"; rooms: number; block: string; floor: number };
export const apartments: Apt[] = JSON.parse(readFileSync(path.join(ROOT, "src/data/inventory.json"), "utf8"));
