# Local measurements before launch (2026-11-25, re-run on 2026-11-26 after the review fixes and the realistic façades)

**Local, înainte de lansare.** These runs are against `wrangler pages dev` on `http://localhost:8789`, not the live URL. They aren't published on `/despre-demo`, which waits for the live runs (spec §10.3, plan Task 10).

## Lighthouse 13.6.0

Run on a production build (`npm run build`, without the test hook), with Chrome for Testing 158 in `--headless=new`. Mobile uses Lighthouse's default throttling (150 ms RTT, 1.6 Mbps, CPU ×4); desktop uses `--preset=desktop`. The raw reports are in `lighthouse/<page>-<mobile|desktop>.report.{json,html}`.

| Page | Device | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS | 3D loaded |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 100 | 100 | 66 | 1.9 s | 0 ms | 0 | no |
| `/` | desktop | 100 | 100 | 100 | 66 | 0.5 s | 28 ms | 0 | yes, after idle |
| `/apartamente/B-8-01` (penthouse) | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0 ms | 0 | no |
| `/apartamente/B-8-01` (penthouse) | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0 ms | 0 | no, not until scrolled to |
| `/bloc/B/etaj/4` | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0 ms | 0 | no |
| `/bloc/B/etaj/4` | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0 ms | 0 | no |
| `/apartamente/B-4-03` | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0 ms | 0 | no |
| `/apartamente/B-4-03` | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0 ms | 0 | no |
| `/vizionare` | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0 ms | 0 | no |
| `/vizionare` | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0 ms | 0 | no |

- **SEO:** the only failing SEO audit on every page is `is-crawlable` („Page is blocked from indexing”). That's the deliberate `noindex`. The 66 vs 63 difference comes from which audits Lighthouse counts as applicable on each page, not from another failure.
- **The 3D on desktop:** the home page's desktop run downloaded the `scene3d` chunk after idle, as designed, and still scored 100. The mobile runs never requested it.
- **What changed during measuring:**
  - The first round ran Chrome with `--use-angle=swiftshader --enable-unsafe-swiftshader`, the software-GPU flags that Playwright needs for WebGL in CI. With them, the home page scored 71 on mobile, with 2.4 s of blocking time. That round found a real cost: probing WebGL on page load blocked a throttled phone for over a second. The probe now runs only when the browser is idle (desktop) or when the visitor taps „Vezi modelul 3D”.
  - The rest of the gap was software compositing caused by the flags themselves (main-thread „other” time), so the table above uses plain `--headless=new`, the way a phone renders.
- Field data from real users (CrUX) won't exist for a low-traffic demo. These are lab numbers only.

## Bundle budget (`npm run build` → `dist/budget.json`)

| What | gzip | Limit |
|---|---|---|
| JavaScript on first paint (the entry chunk; no modulepreload of the 3D) | 102.2 KB | 120 KB |
| The `scene3d` chunk (three, react-three-fiber, both 3D views) | 257.3 KB | 300 KB |
| CSS | 4.8 KB | 25 KB |
| Overview picture, desktop size (WebP) | 87.8 KB | 120 KB |

## Automated tests

- **Vitest:** 104 passed, in 9 files (geometry, inventory, format, filters, scene state, the form's function and schema, prerendered markup).
- **Playwright 1.64.1:** 73 passed, 0 failed, 0 flaky, twice in a row (about 41 s each). The runs were against a test build (`npm run build:test`) served by `wrangler pages dev`, with Turnstile's always-pass test keys. Projects: `desktop` (1280 × 860, software WebGL) and `phone` (375 × 812, touch).
  - Every route type: banner, `noindex` meta and header, and **axe with no violations of any impact** (WCAG 2.1 A/AA plus best practices).
  - Keyboard only: from `/` to a sent viewing request through the 2D controls. One step, picking an option inside the native day `<select>`, uses `selectOption`, because macOS headless Chromium doesn't open a native select with the arrow keys.
  - The 3D: it loads after idle; a real canvas click on block B and then on apartment B-4-02 selects them; filters change the matches; the back button; a stale deep link; a narrow window doesn't auto-load; no WebGL and a failed chunk both show the fallback.
  - Phone: the 3D chunk isn't requested until the tap; the 2D path reaches the form; no horizontal scroll.
  - The form: Romanian errors with focus on the first one; prefill rules; a real send stored in the local KV, once per double click; 403, 422, 429 and 500 messages that keep the typed values; Turnstile loaded on `/vizionare` only.
- **Found and fixed by the tests:**
  - The SVG plan links' accessible names didn't contain their visible text (axe `label-content-name-mismatch`).
  - A double click could send twice.
  - React Router's `v7_startTransition` delayed the filter checkboxes.

## Independent code review (2026-11-26)

A fresh reviewer read the whole build and found 12 issues. All were fixed, then the tests and the Lighthouse runs above were run again.

- **3D picking:** floors that had been faded (above a lower selected floor) stayed unclickable for good, because R3F skips `raycast={undefined}`. A Playwright test now covers it, and it was checked to fail on the old code.
- **Crashes:** an error inside the 3D view could blank the whole page. An error boundary now falls back to the picture.
- **The form:**
  - Every failed send now gets a fresh Turnstile token. The server spends the token before any other check, so a retry after a 422 or 500 used to fail.
  - The day list stays current in a tab left open overnight.
  - A server 422 now points at the day field.
  - Field errors render before focus moves, so screen readers announce them.
- **Focus:** keyboard focus now follows the „Vezi modelul 3D” button and the block-level „Înapoi” when they disappear.
- **Announcements:** the scene's live region speaks only on selection changes, so filter changes aren't announced twice.
- **„Arată” on phones:** it now scrolls to the apartment card.
- **Smaller fixes:**
  - a stale idle callback could start the 3D twice
  - OrbitControls didn't reconnect under StrictMode (dev only)
  - apartments are now memoised
  - the WebGL probe's context is released
  - function responses send `nosniff`
  - the daily-cap counter is written before the record
  - the unused react-hook-form is removed

## Realistic façades (2026-11-26)

The blocks went from plain boxes to modelled buildings, still all in code (`src/three/details.ts`) with no model files or textures:

- **Façades:** windows with frames and mullions on every outside wall, balcony doors, and balconies and terraces with glass railings
- **Building parts:** slab lines between floors, a stone plinth, a clad penthouse floor, roof parapets, lift housing and plant, and entrance canopies
- **Light:** real-time shadows, and reflections from an environment generated in code (three's `RoomEnvironment`)

The first version cost the desktop home page 72 points (911 ms of blocking time), because it built about 3,500 small box geometries during the React render. Writing their vertices straight into typed arrays brought it back to 100 (about 20 ms of blocking time, on two runs). The 3D chunk grew by 3.2 KB; the poster went from 42 to 81 KB.

## Warmer façades and the penthouse in 3D (2026-11-26)

- **Warmer palette:**
  - cream render, with sand-coloured vertical accent stacks
  - bronze frames and metalwork, warm stone, a muted wood-tone penthouse floor
  - warmer light
- **Balconies:** three railing styles, glass, a solid sand parapet and bronze bars with a wood privacy screen. Each vertical stack keeps one style. Some balconies have planters, and the penthouse terraces have a wood deck, planters and loungers.
- **Penthouse plan:** the penthouses got a proper two-row layout. The living room and master bedroom open onto the terrace, with two bedrooms, the bathroom and the hall behind; before, the rooms were 2 m-wide strips. Usable and terrace areas, and so prices, are unchanged: `inventory.json` didn't change.
- **Penthouse 3D view:** each penthouse page has a "Penthouse-ul în 3D" section, a turnable dollhouse built from the plan:
  - floors per room, walls cut at dollhouse height (from `src/core/walls.ts`, with a door between every pair of neighbouring rooms), glazed façades
  - simple furniture and the terrace
  - room names and areas floating over it
  - It loads from the same `scene3d` chunk as the explorer, once a third of its box is on screen (desktop) or on a tap (phones). A first version loaded on idle and cost the penthouse page 7 Lighthouse points on desktop.
