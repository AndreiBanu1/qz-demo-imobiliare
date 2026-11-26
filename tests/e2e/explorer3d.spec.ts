// The 3D view on desktop Chromium with software WebGL (spec §10.2). window.__scene exists only in test builds.
import { test, expect, type Page } from "@playwright/test";
import { open } from "./helpers";

const ready = (page: Page) => expect(page.locator("[data-scene-ready]")).toBeAttached({ timeout: 30_000 });
const sceneMode = (page: Page) => page.evaluate(() => window.__scene?.mode);

test("the canvas replaces the picture after idle, from the scene3d chunk", async ({ page }) => {
  const chunks: string[] = [];
  page.on("request", (r) => r.url().includes("/assets/scene3d-") && chunks.push(r.url()));
  await open(page, "/");
  await ready(page);
  await expect.poll(() => sceneMode(page)).toBe("ready");
  expect(chunks).toHaveLength(1);
  await expect(page.getByRole("img", { name: /Model 3D al ansamblului/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rotește la stânga" })).toBeVisible();
});

test("the block buttons drive the 3D view, the live region and the URL", async ({ page }) => {
  await open(page, "/");
  await ready(page);
  await page.getByRole("button", { name: /^Bloc B/ }).click();
  await expect(page).toHaveURL(/\?bloc=B$/);
  await expect(page.getByTestId("scene-live")).toHaveText(/^Bloc B: /);
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.__scene?.state))).toBe(JSON.stringify({ block: "B", floor: null, apartment: null }));
});

test("a real click on block B in the canvas selects it", async ({ page }) => {
  await open(page, "/?status=toate");
  await ready(page);
  await page.waitForTimeout(300);
  const pt = await page.evaluate(() => window.__scene?.api?.screenPoint("B"));
  expect(pt).toBeTruthy();
  await page.mouse.click(pt!.x, pt!.y);
  await expect(page).toHaveURL(/bloc=B/);
  // Once the camera settles, click an apartment on floor 4, then the apartment itself.
  await page.getByRole("button", { name: /^Etaj 4,/ }).click();
  await page.waitForTimeout(1500);
  const apt = await page.evaluate(() => window.__scene?.api?.screenPoint("B-4-02"));
  expect(apt).toBeTruthy();
  await page.mouse.click(apt!.x, apt!.y);
  await expect(page).toHaveURL(/ap=B-4-02/);
  await expect(page.getByRole("article", { name: "Apartament B-4-02" })).toBeVisible();
});

test("filters change what matches in the scene", async ({ page }) => {
  await open(page, "/");
  await ready(page);
  const n = () => page.evaluate(() => window.__scene?.matches.length);
  await expect.poll(n).toBe(56);
  await page.getByRole("checkbox", { name: "Penthouse" }).check();
  await expect.poll(n).toBeLessThan(7);
  await expect(page.getByRole("button", { name: /^Bloc A/ })).toContainText("potrivite");
});

test("the back button steps back through the selection", async ({ page }) => {
  await open(page, "/");
  await ready(page);
  await page.getByRole("button", { name: /^Bloc C/ }).click();
  await page.getByRole("button", { name: /^Etaj 2,/ }).click();
  await expect(page).toHaveURL(/bloc=C&etaj=2/);
  await page.goBack();
  await expect(page).toHaveURL(/\?bloc=C$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("scene-live")).toHaveText(/^Ansamblul Dealul Teilor/);
});

test("a stale deep link falls back to the overview", async ({ page }) => {
  await open(page, "/?bloc=Z&etaj=99&ap=X-1-01");
  await expect(page.getByTestId("scene-live")).toHaveText(/^Ansamblul Dealul Teilor/);
  await expect(page.getByRole("button", { name: "Ansamblu" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("narrow desktop window", () => {
  test.use({ viewport: { width: 900, height: 800 } });
  test("doesn't auto-load the 3D, but the button does", async ({ page }) => {
    const chunks: string[] = [];
    page.on("request", (r) => r.url().includes("/assets/scene3d-") && chunks.push(r.url()));
    await open(page, "/");
    await page.waitForTimeout(1500);
    expect(chunks).toHaveLength(0);
    await page.getByRole("button", { name: "Vezi modelul 3D" }).click();
    await ready(page);
    expect(chunks).toHaveLength(1);
  });
});

test("no WebGL: the fallback line and links, and the 2D path still works", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test override
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === "webgl" || type === "webgl2") return null;
      return orig.call(this, type, ...rest);
    };
  });
  await open(page, "/");
  await expect(page.getByText("Modelul 3D nu poate fi afișat pe acest dispozitiv.")).toBeVisible();
  await page.getByRole("button", { name: /^Bloc A/ }).click();
  await page.getByRole("button", { name: /^Etaj 1,/ }).click();
  await expect(page.getByRole("group", { name: "Planul blocului A, etajul 1" })).toBeVisible();
});

test("a 3D chunk that fails to load leaves the picture and the fallback", async ({ page }) => {
  await page.route("**/assets/scene3d-*", (r) => r.abort());
  await open(page, "/");
  await expect(page.getByText("Modelul 3D nu poate fi afișat pe acest dispozitiv.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("img", { name: "Vedere de ansamblu a celor trei blocuri, A, B și C" })).toBeVisible();
});

test("floors faded above a lower selection become clickable again", async ({ page }) => {
  // Regression (review, 2026-11-26): R3F skips `raycast={undefined}`, so floors once faded stayed unpickable.
  await open(page, "/?status=toate");
  await ready(page);
  await page.getByRole("button", { name: /^Bloc B/ }).click();
  await page.getByRole("button", { name: /^Etaj 2,/ }).click(); // floors 3–8 fade and stop taking clicks
  await page.getByRole("button", { name: /^Etaj 6,/ }).click(); // floor 6 is solid again
  await page.waitForTimeout(1500);
  const pt = await page.evaluate(() => window.__scene?.api?.screenPoint("B-6-02"));
  expect(pt).toBeTruthy();
  await page.mouse.click(pt!.x, pt!.y);
  await expect(page).toHaveURL(/ap=B-6-02/);
});

test.describe("penthouse 3D view", () => {
  test("a penthouse page loads its 3D model once scrolled near, from the shared chunk", async ({ page }) => {
    const chunks: string[] = [];
    page.on("request", (r) => r.url().includes("/assets/scene3d-") && chunks.push(r.url()));
    await open(page, "/apartamente/B-8-01");
    await page.waitForTimeout(1500);
    expect(chunks, "not before the section is near the viewport").toHaveLength(0);
    await page.getByRole("heading", { name: "Penthouse-ul în 3D" }).scrollIntoViewIfNeeded();
    await expect(page.locator("[data-unit-ready]")).toBeAttached({ timeout: 30_000 });
    await expect(page.getByRole("img", { name: /Model 3D al penthouse-ului B-8-01/ })).toBeVisible();
    expect(chunks).toHaveLength(1);
  });

  test("other apartments have no 3D section", async ({ page }) => {
    await open(page, "/apartamente/B-4-03");
    await expect(page.getByRole("heading", { name: "Penthouse-ul în 3D" })).toHaveCount(0);
  });

  test("the penthouse card in the explorer links to the 3D view", async ({ page }) => {
    await open(page, "/?ap=B-8-01");
    await page.getByRole("article", { name: "Apartament B-8-01" }).getByRole("link", { name: "Penthouse-ul în 3D" }).click();
    await expect(page).toHaveURL(/\/apartamente\/B-8-01#vedere-3d$/);
  });

  test("without WebGL it explains and the plan stays", async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error test override
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (type === "webgl" || type === "webgl2") return null;
        return orig.call(this, type, ...rest);
      };
    });
    await open(page, "/apartamente/B-8-01");
    await page.getByRole("heading", { name: "Penthouse-ul în 3D" }).scrollIntoViewIfNeeded();
    await expect(page.getByText("Vederea 3D nu poate fi afișată pe acest dispozitiv.")).toBeVisible();
    await expect(page.getByRole("img", { name: /Planul apartamentului B-8-01/ })).toBeVisible();
  });
});
