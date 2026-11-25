import { defineConfig } from "@playwright/test";

// The built site with the real Pages Function (`npm run dev:full`: a test build with VITE_SCENE_HOOK=1, served by
// wrangler pages dev with a local KV and Turnstile's always-pass test keys). Form tests need network access to
// challenges.cloudflare.com, where the Turnstile script and siteverify live, even with the test keys.
const baseURL = "http://localhost:8789";
// Headless Chromium has no GPU; SwiftShader gives it software WebGL for the 3D tests.
const webgl = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"], ["json", { outputFile: "test-results/results.json" }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL, trace: "retain-on-failure", launchOptions: { args: webgl } },
  projects: [
    { name: "desktop", testIgnore: ["phone.spec.ts"], use: { viewport: { width: 1280, height: 860 } } },
    { name: "phone", testIgnore: ["keyboard.spec.ts", "explorer3d.spec.ts"], use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run dev:full",
    url: baseURL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    stdout: "ignore",
    stderr: "pipe",
  },
});
