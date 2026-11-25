// Cloudflare's published always-pass test site key; production builds must set VITE_TURNSTILE_SITE_KEY
// (scripts/check-deploy-env.mjs refuses to deploy a test key).
const TEST_SITE_KEY = "1x00000000000000000000AA";

export const site = {
  project: "Dealul Teilor",
  developer: "Cadran Rezidențial",
  city: "Cluj-Napoca",
  url: "https://dealul-teilor-demo.pages.dev",
  qzUrl: "https://qualityzone.netlify.app/ro",
  turnstileSiteKey: (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || TEST_SITE_KEY,
  /** Test builds only (npm run dev:full): exposes window.__scene for Playwright and the poster script. */
  sceneHook: import.meta.env.VITE_SCENE_HOOK === "1",
};
