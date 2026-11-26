# Live measurements (2026-11-26)

Against https://dealul-teilor-demo.pages.dev, the first deploy (a direct upload with `npm run deploy`, built with the real Turnstile site key).

## Live checks

| Check | Result |
|---|---|
| `/`, `/bloc/A`, `/apartamente/B-8-01`, `/despre-demo` | `200`, `x-robots-tag: noindex, nofollow`, and the `noindex, nofollow` meta tag |
| A static file (`/assets/*.js`) | `200`, `x-robots-tag: noindex, nofollow`, `cache-control: public, max-age=31536000, immutable`, `nosniff` |
| `/nu-exista` | `404` with the site's 404 page and `noindex` |
| `POST /api/vizionare` with a valid request and no Turnstile token | `403`, `{"error":"turnstile"}`, `noindex`, `nosniff` |
| The same with a made-up token | `403`, `{"error":"turnstile"}` |
| `wrangler pages secret list` | `TURNSTILE_SECRET` is set on the production environment (a missing secret would also answer `403`, so the row above doesn't prove it alone) |
| `POST /api/vizionare` with a JSON body instead of a form | `422`, `{"error":"invalid"}` |
| `GET /api/vizionare` | `405`, `{"error":"method"}` |
| The 3D explorer, in the app's browser pane | loads on „Vezi modelul 3D”, with the block labels |
| The penthouse 3D on `/apartamente/B-8-01` | loads, with room names and areas |
| `/vizionare?apartament=B-8-01` | the apartment is preselected; the Turnstile script loads with the real site key `0x4AAAAAAGT5Q48hFe3tANa9`; no console errors |

**Not done: one form send by a person.** The live Turnstile issued no token to the automated browser, which is its bot check working, so no request was sent. The KV namespace is empty until someone sends one from a real browser.

## Lighthouse 13.6.0

Chrome for Testing 158 in `--headless=new`. Mobile uses Lighthouse's default throttling (150 ms RTT, 1.6 Mbps, CPU ×4); desktop uses `--preset=desktop`. The raw reports are in `lighthouse/<page>-<mobile|desktop>.report.{json,html}`.

| Page | Device | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS | 3D loaded |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 100 | 100 | 66 | 0.8 s | 1.6 s | 30 ms | 0 | no |
| `/` | desktop | 100 | 100 | 100 | 66 | 0.2 s | 0.4 s | 30 ms | 0 | yes, after idle |
| `/bloc/B/etaj/4` | mobile | 100 | 100 | 100 | 63 | 0.9 s | 0.9 s | 0 ms | 0 | no |
| `/bloc/B/etaj/4` | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0.2 s | 0 ms | 0 | no |
| `/apartamente/B-4-03` | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0.8 s | 30 ms | 0 | no |
| `/apartamente/B-4-03` | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0.2 s | 0 ms | 0 | no |
| `/apartamente/B-8-01` (penthouse) | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0.8 s | 0 ms | 0 | no |
| `/apartamente/B-8-01` (penthouse) | desktop | 100 | 100 | 100 | 63 | 0.2 s | 0.2 s | 0 ms | 0 | no, not until scrolled to |
| `/vizionare` | mobile | 100 | 100 | 100 | 63 | 0.8 s | 0.8 s | 0 ms | 0 | no |
| `/vizionare` | desktop | 100 | 100 | 100 | 63 | 0.3 s | 0.3 s | 0 ms | 0.023 | no |

- **SEO:** the only failing SEO audit on every page is `is-crawlable` („Page is blocked from indexing”), the deliberate `noindex`.
- These are lab numbers from one run per page. Field data from real users (CrUX) won't exist for a low-traffic demo.

## axe-core 4.14.1 on every live page

`axe-live.mjs` (in this folder) opened all 133 prerendered pages plus `/nu-exista`, at 375 px and at 1280 px: 268 runs. The raw output is `axe-live.json`.

- **Violations of any impact: 0.**
- „Needs review”: `color-contrast` on 251 runs. axe couldn't work out the contrast of some elements by itself (it does this for text over images, gradients or semi-transparent backgrounds) and asks for a manual check; the raw output doesn't record which elements. Lighthouse's accessibility audit passed contrast on all 10 runs above.
- The Turnstile iframe (third-party) is excluded, as in the local tests.

## Not run against the live URL

- **Playwright:** the suite runs against a local test build with Turnstile's always-pass test keys (73 passed twice, see `../local-2026-11-25/rezumat.md`). Against the live site, the form tests can't get a token, by design.
- **CI:** the first run on GitHub ([run 45844594092](https://github.com/AndreiBanu1/qz-demo-imobiliare/actions/runs/45844594092), Ubuntu) passed: lint, 104 unit tests and 73 Playwright tests, in 4 min.
