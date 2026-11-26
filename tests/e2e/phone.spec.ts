// Phone, 375 × 812, touch (spec §10.2). Runs in the "phone" project only.
import { test, expect } from "@playwright/test";
import { open } from "./helpers";

test("the 3D chunk isn't requested until „Vezi modelul 3D” is tapped", async ({ page }) => {
  const chunks: string[] = [];
  page.on("request", (r) => r.url().includes("/assets/scene3d-") && chunks.push(r.url()));
  await open(page, "/");
  await page.waitForTimeout(2500);
  expect(chunks).toHaveLength(0);
  await page.getByRole("button", { name: "Vezi modelul 3D" }).tap();
  await expect(page.locator("[data-scene-ready]")).toBeAttached({ timeout: 30_000 });
  expect(chunks).toHaveLength(1);
});

test("the 2D path reaches an apartment page and the form", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: /^Bloc B/ }).tap();
  await page.getByRole("button", { name: /^Etaj 4,/ }).tap();
  await page.getByRole("group", { name: "Planul blocului B, etajul 4" }).getByRole("link", { name: /^B-4-03,/ }).tap();
  const card = page.getByRole("article", { name: "Apartament B-4-03" });
  await card.getByRole("link", { name: "Vezi apartamentul" }).tap();
  await expect(page).toHaveURL(/\/apartamente\/B-4-03$/);
  await page.getByRole("main").getByRole("link", { name: "Programează o vizionare" }).tap();
  await expect(page).toHaveURL(/\/vizionare\?apartament=B-4-03/);
  await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("B-4-03");
});

test("no horizontal scroll on any main page", async ({ page }) => {
  for (const route of ["/", "/apartamente", "/bloc/B/etaj/4", "/apartamente/B-4-03", "/vizionare"]) {
    await open(page, route);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, route).toBeLessThanOrEqual(0);
  }
});

test("on a phone the penthouse 3D loads only when asked", async ({ page }) => {
  const chunks: string[] = [];
  page.on("request", (r) => r.url().includes("/assets/scene3d-") && chunks.push(r.url()));
  await open(page, "/apartamente/A-6-02");
  await page.waitForTimeout(2000);
  expect(chunks).toHaveLength(0);
  await page.getByRole("button", { name: "Vezi penthouse-ul în 3D" }).tap();
  await expect(page.locator("[data-unit-ready]")).toBeAttached({ timeout: 30_000 });
  expect(chunks).toHaveLength(1);
});
