// The viewing form against the real function (spec §10.2), with Turnstile's always-pass test keys.
import { test, expect, type Page } from "@playwright/test";
import { kv, kvKeys, open, apartments } from "./helpers";

const sold = apartments.find((a) => a.status === "vandut")!.id;

async function fill(page: Page) {
  await page.getByLabel("Prenumele").fill("Ana");
  await page.getByLabel("Email").fill("ana@exemplu.ro");
  await page.getByLabel("Ziua preferată").selectOption({ index: 1 });
  await page.getByRole("radio", { name: "12–14" }).check({ force: true });
  await page.getByRole("checkbox", { name: /Sunt de acord/ }).check();
}

const tokenReady = (page: Page) =>
  page.waitForFunction(() => !!document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')?.value, null, { timeout: 30_000 });

test("an empty submit shows the Romanian errors and focuses the first", async ({ page }) => {
  await open(page, "/vizionare");
  await page.getByRole("button", { name: "Trimite cererea" }).click();
  await expect(page.getByText("Alege apartamentul pe care vrei să-l vezi.")).toBeVisible();
  await expect(page.getByText("Scrie-ți prenumele (2–40 de caractere).")).toBeVisible();
  await expect(page.getByText("Bifează acordul ca să putem păstra cererea.")).toBeVisible();
  await expect(page.getByLabel("Apartamentul", { exact: true })).toBeFocused();
  await expect(page.getByTestId("form-status")).toHaveText("Verifică câmpurile marcate.");
});

test("the apartment is pre-filled; a sold or unknown id is ignored", async ({ page }) => {
  await open(page, "/vizionare?apartament=B-4-03");
  await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("B-4-03");
  await open(page, `/vizionare?apartament=${sold}`);
  await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("");
  await open(page, "/vizionare?apartament=Z-1-01");
  await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Apartamentul", { exact: true }).locator(`option[value="${sold}"]`)).toHaveCount(0);
});

test("a valid request reaches the real function and lands in the local KV, once per click", async ({ page }) => {
  const before = new Set(kvKeys());
  let posts = 0;
  page.on("request", (r) => r.url().endsWith("/api/vizionare") && r.method() === "POST" && posts++);
  await open(page, "/vizionare?apartament=A-0-01");
  await fill(page);
  await page.getByLabel("Mesaj").fill("Aș vrea să văd și parcarea.");
  await tokenReady(page);
  await page.getByRole("button", { name: "Trimite cererea" }).dblclick();
  await expect(page.getByRole("heading", { name: "Cererea ta a fost trimisă" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Subiect: Vizionare nouă: A-0-01")).toBeVisible();
  expect(posts).toBe(1);
  // Other specs run in parallel and write to the same KV, so look for this request by its content.
  const added = kvKeys().filter((k) => !before.has(k)).map((k) => JSON.parse(kv("get", k, "--text").toString()));
  const mine = added.filter((r) => r.apartament === "A-0-01" && r.mesaj === "Aș vrea să văd și parcarea.");
  expect(mine).toHaveLength(1);
  const rec = mine[0];
  expect(rec).toMatchObject({ apartament: "A-0-01", prenume: "Ana", email: "ana@exemplu.ro", interval: "12-14", mesaj: "Aș vrea să văd și parcarea.", acord: "da" });
});

for (const [status, body, message] of [
  [403, { error: "turnstile" }, "Nu am putut verifica că nu ești un robot. Încearcă din nou."],
  [422, { error: "invalid" }, "Verifică câmpurile marcate."],
  [429, { error: "limit" }, "Formularul demonstrativ a primit prea multe cereri azi. Încearcă mâine."],
  [500, { error: "server" }, "Cererea nu a putut fi trimisă. Încearcă din nou."],
] as const) {
  test(`a ${status} response shows its message and keeps the typed values`, async ({ page }) => {
    await page.route("**/api/vizionare", (r) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }));
    await open(page, "/vizionare?apartament=B-4-03");
    await fill(page);
    await tokenReady(page);
    await page.getByRole("button", { name: "Trimite cererea" }).click();
    await expect(page.getByTestId("form-status")).toHaveText(message);
    await expect(page.getByLabel("Prenumele")).toHaveValue("Ana");
    await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("B-4-03");
  });
}

test("no token yet gives the Turnstile message, not a generic error", async ({ page }) => {
  await page.route("**/challenges.cloudflare.com/**", (r) => r.abort());
  await open(page, "/vizionare?apartament=B-4-03");
  await fill(page);
  await page.getByRole("button", { name: "Trimite cererea" }).click();
  await expect(page.getByTestId("form-status")).toHaveText(/Verificarea anti-robot nu s-a putut încărca|Nu am putut verifica că nu ești un robot/);
});

test("the Turnstile script loads on /vizionare only", async ({ page }) => {
  const seen: string[] = [];
  page.on("request", (r) => r.url().includes("challenges.cloudflare.com") && seen.push(new URL(page.url()).pathname));
  for (const route of ["/", "/apartamente", "/apartamente/B-4-03", "/despre-demo"]) {
    await open(page, route);
    await page.waitForTimeout(300);
  }
  expect(seen).toEqual([]);
  await open(page, "/vizionare");
  await expect.poll(() => seen.length).toBeGreaterThan(0);
});
