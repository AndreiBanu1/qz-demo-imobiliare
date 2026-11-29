# Dealul Teilor: a Quality Zone demo

**Dealul Teilor** is a presentation site for an invented residential project by an invented developer, **Cadran Rezidențial**. Visitors turn a 3D model of the three blocks, pick a block, then a floor, then an apartment, and see straight away what is free, reserved or sold. A 2D path (buttons, SVG floor plans, a list) does the same job with a keyboard, a screen reader, or a phone that never downloads the 3D code.

It is demo 5 in Quality Zone's proof-of-work roadmap (`~/Documents/Proiecte/quality-zone/roadmap.md`):

- design: `docs/superpowers/specs/2026-11-25-demo-5-imobiliare-design.md` (in the quality-zone repo)
- plan: `docs/superpowers/plans/2026-11-25-demo-5-imobiliare.md` (in the quality-zone repo)

> Site demonstrativ realizat de Quality Zone. Cadran Rezidențial și Dealul Teilor sunt nume inventate. Proiectul nu există. Prețurile sunt ilustrative, fără TVA.

**Names:** a web search on 2026-11-25 found no developer, company or project with either name, and the owner checked both on termene.ro and ONRC on 2026-11-29. „Arcada Rezidențial” was dropped because it was too close to Arcada Imobiliare SRL.

## What's in it

- `/`: the explorer. It shows the overview picture at once, and the 3D after idle on wide screens with a mouse. Elsewhere the 3D loads on „Vezi modelul 3D”. It also has the filters and the results.
- `/apartamente`: the list, with filters and sorting.
- `/bloc/A|B|C` and `/bloc/:bloc/etaj/:etaj`: the block and floor pages, with SVG plans. They work without JavaScript.
- `/apartamente/:id`: the apartment page, with its plan, the room areas, the price and „Programează o vizionare”.
- `/vizionare`: the viewing-request form, which posts to `POST /api/vizionare` (a Pages Function). The function checks Turnstile and a daily cap, then stores the request in Workers KV for 30 days. No email is sent.
- `/despre-demo` and `/confidentialitate`.

All 133 routes plus `404.html` are prerendered. Every page and response is `noindex, nofollow`.

## How it's built

- React 19, react-router-dom 6, Vite 5 with an SSR prerender step, Tailwind 3 and zod.
- **3D:** three plus @react-three/fiber, with the blocks made of boxes from the same rectangles as the plans (`src/data/geometry.ts`). There are no model files and no textures.
- **Loading the 3D:** the 3D code lives in one chunk, `scene3d-*.js`. Only `ExplorerShell`'s dynamic `import("@/three/scene3d")` reaches it. ESLint forbids static imports of `three`, `@react-three/*` and `src/three/*` outside `src/three`.
- **Inventory:** `src/data/inventory.json` comes from `npm run inventory` (a seeded generator, `SEED = 59`). A unit test checks the file is current.
- **Overview picture:** `public/model/ansamblu-{800,1600}.webp` comes from `npm run poster`, which renders the real scene with Playwright. It needs the site running.
- **Hosting:** Cloudflare Pages, project `dealul-teilor-demo`, with the KV binding `VIZIONARI` and the secret `TURNSTILE_SECRET`.

## Commands

```bash
npm install
npm run dev:full      # test build (VITE_SCENE_HOOK=1) + wrangler pages dev on http://localhost:8789
npm test              # Vitest
npx playwright test   # Playwright (desktop + phone), starts dev:full if nothing runs on :8789
npm run lint
npm run build         # type checks, two Vite builds, prerender, verify-seo, check-budget
npm run inbox -- --local   # list viewing requests from the local KV into inbox/
```

`npm run build` fails when:

- any page misses the banner, `noindex, nofollow` or `lang="ro"`, or uses a cedilla ş/ţ (`scripts/verify-seo.mjs`)
- first-paint JS goes over 120 KB gzip, the 3D chunk over 300 KB, the CSS over 25 KB or the poster over 120 KB (`scripts/check-budget.mjs`)
- any HTML references the 3D chunk

The very first build before a poster exists needs `POSTER_BOOTSTRAP=1`.

**Local Turnstile:** `.dev.vars.example` holds Cloudflare's always-pass test secret, and the build falls back to the test site key. The form tests need network access to `challenges.cloudflare.com`.

## Deploy

Live at https://dealul-teilor-demo.pages.dev since 2026-11-26, as a direct upload from this machine with `npm run deploy`. The code is at https://github.com/AndreiBanu1/qz-demo-imobiliare; CI (`.github/workflows/ci.yml`) runs lint, unit tests, the build and Playwright on every push, but doesn't deploy. What is set up on Cloudflare:

- Pages project `dealul-teilor-demo`, production branch `main`.
- KV namespace `dealul-teilor-vizionari` (id in `wrangler.toml`), bound as `VIZIONARI`.
- Turnstile widget „Dealul Teilor demo” for `dealul-teilor-demo.pages.dev`, managed mode, site key `0x4AAAAAAGT5Q48hFe3tANa9` (public). Its secret is the Pages secret `TURNSTILE_SECRET`; it is not in the repo.

To deploy again:

```bash
VITE_TURNSTILE_SITE_KEY=0x4AAAAAAGT5Q48hFe3tANa9 npm run deploy
```

`check-deploy-env` refuses a missing key or a Turnstile test key, before and after the build.

Still to do: one form send by a person from a real phone (the live Turnstile gives automated Chromium no token). The live results are in `docs/rezultate/2026-11-26/rezumat.md`.

## Local results

See `docs/rezultate/local-2026-11-25/rezumat.md`:

- Lighthouse: 100 for performance, accessibility and best practices on all 8 runs. SEO is 63–66, failing only the deliberate `is-crawlable`.
- Tests: 86 unit and 66 Playwright tests passed.
