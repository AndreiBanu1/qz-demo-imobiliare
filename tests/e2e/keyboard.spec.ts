// Keyboard only (spec §10.2): from the home page to a sent viewing request through the 2D controls, using only
// Tab, Shift+Tab, Space, Enter, and typing (plus the arrow keys a native <select> needs).
import { test, expect } from "@playwright/test";
import { kv, kvKeys, open, tabTo } from "./helpers";

test("home → filters → block B, floor 4 → apartment → form → sent", async ({ page }) => {
  const before = new Set(kvKeys());
  await open(page, "/");

  await tabTo(page, page.getByRole("checkbox", { name: "2 camere" }));
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/camere=2/);

  await tabTo(page, page.getByRole("button", { name: /^Bloc B/ }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/bloc=B/);

  await tabTo(page, page.getByRole("button", { name: /^Etaj 4,/ }));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("scene-live")).toHaveText(/Bloc B, etajul 4: 2 apartamente potrivite din 6/);

  await tabTo(page, page.getByRole("group", { name: "Planul blocului B, etajul 4" }).getByRole("link", { name: /^B-4-03,/ }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/ap=B-4-03/);
  const card = page.getByRole("article", { name: "Apartament B-4-03" });
  await expect(card).toBeVisible();

  await tabTo(page, card.getByRole("link", { name: "Programează o vizionare" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/vizionare\?apartament=B-4-03/);
  await expect(page.locator("html[data-hydrated=true]")).toBeAttached();
  await expect(page.getByLabel("Apartamentul", { exact: true })).toHaveValue("B-4-03");

  await tabTo(page, page.getByLabel("Prenumele"));
  await page.keyboard.type("Ana");
  await page.keyboard.press("Tab");
  await page.keyboard.type("ana@exemplu.ro");
  await tabTo(page, page.getByLabel("Ziua preferată"));
  // Choosing an option inside a native <select> is the browser's own UI (macOS opens a menu on ArrowDown, which
  // headless Chromium doesn't), so this one step sets the value directly; reaching the field is what's tested.
  await page.getByLabel("Ziua preferată").selectOption({ index: 1 });
  await expect(page.getByLabel("Ziua preferată")).not.toHaveValue("");
  await tabTo(page, page.getByRole("radio", { name: "10–12" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("checkbox", { name: /Sunt de acord/ }));
  await page.keyboard.press("Space");

  const submit = page.getByRole("button", { name: "Trimite cererea" });
  // Turnstile's test key passes without interaction, but its token arrives asynchronously.
  await page.waitForFunction(() => !!document.querySelector('input[name="cf-turnstile-response"]')?.getAttribute("value"), null, { timeout: 30_000 }).catch(() => {});
  await tabTo(page, submit);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Cererea ta a fost trimisă" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Ce ar primi echipa de vânzări" })).toBeVisible();

  // Other specs run in parallel and write to the same KV, so look for this request by its content.
  const added = kvKeys().filter((k) => !before.has(k)).map((k) => JSON.parse(kv("get", k, "--text").toString()));
  expect(added.filter((r) => r.apartament === "B-4-03" && r.interval === "10-12")).toHaveLength(1);
});
