// Every route type (spec §10.2): the banner, noindex in the meta tag and the header, and axe with no violations.
import { test, expect } from "@playwright/test";
import { expectNoAxeViolations, open, apartments } from "./helpers";

const sold = apartments.find((a) => a.status === "vandut")!.id;
const ROUTES = ["/", "/apartamente", "/bloc/B", "/bloc/B/etaj/4", "/apartamente/B-4-03", `/apartamente/${sold}`, "/apartamente/B-8-01", "/vizionare", "/despre-demo", "/confidentialitate"];

for (const route of ROUTES) {
  test(`${route}: banner, noindex and no axe violations`, async ({ page }) => {
    const res = await open(page, route);
    expect(res?.status()).toBe(200);
    expect(res?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.getByRole("link", { name: "Site demonstrativ realizat de Quality Zone" })).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expectNoAxeViolations(page);
  });
}

test("an unknown path gets the 404 page with a 404 status", async ({ page }) => {
  const res = await open(page, "/nu-exista");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Pagina nu există" })).toBeVisible();
  await expectNoAxeViolations(page);
});

test("an unknown apartment or floor shows the not-found content", async ({ page }) => {
  await open(page, "/apartamente/Z-1-01");
  await expect(page.getByRole("heading", { name: "Pagina nu există" })).toBeVisible();
  await open(page, "/bloc/A/etaj/8");
  await expect(page.getByRole("heading", { name: "Pagina nu există" })).toBeVisible();
});

test("static files and the function carry noindex too", async ({ request }) => {
  for (const url of ["/model/ansamblu-800.webp", "/favicon.svg", "/robots.txt"]) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    expect(res.headers()["x-robots-tag"], url).toBe("noindex, nofollow");
  }
  const api = await request.get("/api/vizionare");
  expect(api.status()).toBe(405);
  expect(api.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect((await request.get("/robots.txt")).ok()).toBe(true);
  expect(await (await request.get("/robots.txt")).text()).toContain("Allow: /");
});

test("prices always come with the illustrative label", async ({ page }) => {
  for (const route of ["/", "/apartamente", "/apartamente/B-4-03", "/bloc/B/etaj/4"]) {
    await open(page, route);
    await expect(page.getByText("Prețuri ilustrative, fără TVA").first()).toBeVisible();
  }
});

test("a sold apartment offers no viewing", async ({ page }) => {
  await open(page, `/apartamente/${sold}`);
  await expect(page.getByRole("main").getByRole("link", { name: "Programează o vizionare" })).toHaveCount(0);
  await expect(page.getByText("Vândut. Vezi mai jos apartamente asemănătoare libere.")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("floor, apartment and list pages show their content and links", async ({ page }) => {
    await page.goto("/bloc/B/etaj/4");
    const plan = page.getByRole("group", { name: "Planul blocului B, etajul 4" });
    await expect(plan.getByRole("link")).toHaveCount(6);
    await expect(plan.getByRole("link", { name: "B-4-03, 2 camere, liber, 65,00 m²" })).toHaveAttribute("href", "/apartamente/B-4-03");
    await page.goto("/apartamente/B-4-03");
    await expect(page.getByRole("heading", { name: "Apartament B-4-03" })).toBeVisible();
    await expect(page.getByRole("table")).toContainText("Suprafață utilă");
    await page.goto("/apartamente");
    await expect(page.getByRole("table").getByRole("link")).toHaveCount(56);
  });

  test("the form explains that it needs JavaScript", async ({ page, request }) => {
    await page.goto("/vizionare");
    await expect(page.getByRole("button", { name: "Trimite cererea" })).toBeDisabled();
    // Playwright's no-JS mode still parses <noscript> as text, so check the served HTML instead.
    const html = await (await request.get("/vizionare")).text();
    expect(html).toMatch(/<noscript><p[^>]*>Formularul are nevoie de JavaScript/);
    expect(await (await request.get("/apartamente")).text()).toMatch(/<noscript><p[^>]*>Filtrele au nevoie de JavaScript/);
  });
});

test("filters in the URL apply after hydration, and bad values are ignored", async ({ page }) => {
  await open(page, "/apartamente?camere=4&status=toate");
  await expect(page.getByText("6 apartamente găsite")).toBeVisible();
  await open(page, "/apartamente?camere=9&pret=abc");
  await expect(page.getByText("56 de apartamente găsite")).toBeVisible();
  await open(page, "/apartamente?camere=4&blocuri=A&etaje=p-2&status=toate");
  await expect(page.getByText("Niciun apartament nu se potrivește cu filtrele alese.")).toBeVisible();
  await page.getByRole("button", { name: "Resetează filtrele" }).last().click();
  await expect(page.getByText("56 de apartamente găsite")).toBeVisible();
});
