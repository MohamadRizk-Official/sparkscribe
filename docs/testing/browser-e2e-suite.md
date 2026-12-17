# Browser end-to-end suite (`qa/e2e/`)

`npm test` runs plain Node scripts. The pages themselves (layout, focus, dialogs, a real file going through the real
decoder) are checked by a second, separate suite that runs **inside a browser page** served by a local harness. It is
not part of `npm test` and it is never built into the site; it is run by hand before a release. This page explains how
it is put together. The release steps that use it are in [../launch/21-release-runbook.md](../launch/21-release-runbook.md).

## The harness

`qa/harness/dev-mock.mjs` starts the real Vite dev server (`node qa/harness/dev-mock.mjs [port]`, default 5190) with:

- the real `/api/*` code, but a fake signed-in user, an in-memory database (`tests/memory-store.mjs`) and the mock AI
  provider, so nothing reaches Supabase or Anthropic. `HARNESS_REAL_AI=1` switches to the real model for demonstrations
  (synthetic recordings only). Billing and the Stripe webhook answer `501 not_in_harness`; the browser mock answers
  `/api/billing` itself.
- `qa/harness/browser-mock.js`, injected into every page. It answers the Supabase REST, RPC and auth calls the pages
  make, keeps its rows in `sessionStorage` (mirrored to the dev server's store so `/api/*` sees the same rows), offers
  a fake processing worker with canned lines (the real message protocol, no model download) and a Cloudflare Turnstile
  stand-in.
- test-only endpoints under `/__harness/`: `seed`, `artifact`, `artifact-write`, `artifacts`, `state`, `fail` (make the
  mock AI fail), `model`, `ai-limits`, `plan`, `across`, `delete-recording`.

`qa/harness/static-stall.mjs` is a different, smaller server: it serves the production build (`dist/`) with the site's
security headers and can make the FFmpeg download stall half way (`GET /__stall?on=1`), to see what a person sees when
the converter download stops. `qa/harness/make-seed.mjs` writes `seed.json`, the starting recordings.

## Knobs

A page changes what the mock does through `window.__qaKnobs({ ... })`. The settings are kept in `sessionStorage`
under `__qa`, so they survive a reload (a knob that matters at load time, such as `plan`, is set first and the page
reloaded). Some of them: `worker` (`fake` or `real`), `runMs`, `lines` (`meeting`, `unicode`, `empty`, `one`),
`saveDelayMs`, `failSave`, `failPatch`, `failDelete`, `signedOut`, `noConsent`, `plan` (`free`, `flash`, `bolt`,
`thunder`, ...), `turnstile` (`pass`, `fail`, `slow`, `expire`, `interactive`, `unavailable`), `recovery`, `yearly`,
`upgrades`, `checkoutOk`. The complete list is the comment at the top of `qa/harness/browser-mock.js`. Outside the
harness `knobs()` returns an empty object (`qa/e2e/lib.js`; checked by `tests/qa-e2e-lib-test.mjs`).

## Writing and running a suite

Each `*.e2e.js` file exports one or more async functions (usually `run()`). The file's top comment says which page to
open first and which knobs to set. A suite imports the helpers from `qa/e2e/lib.js`:

| helper | use |
|---|---|
| `$`, `$$`, `visible` | query the page; `visible` is false for hidden or zero-size elements |
| `waitFor(pred, { timeout, every, what })` | poll until the predicate is truthy; a throwing predicate means "not yet" |
| `makeWav(seconds, sampleRate)` | a real 16-bit mono WAV of tone bursts with pauses, so decoders see real audio |
| `feed(file)` | put a file in the file input and fire `change` |
| `runTests([[name, fn], ...])` | run one after another; results are collected, never thrown: `{ passed, failed, results }` |
| `assert`, `eq` | throw a clear message (`eq` says expected and got) |
| `dbRows()`, `harnessState()` | read the mock database and the dev server's state |

A suite is run by opening the page in a browser (normally through Playwright or the Chrome DevTools protocol) and
evaluating `(await import('/qa/e2e/<name>.e2e.js')).run()`. Suites whose session would make an app page redirect
(password reset, sign-in) run from `/qa/e2e/host.html`, a blank page with no app code. Suites that need a page load
between steps are split into stages (`pending-privacy`, `across`, `thunder`).

## What each suite covers

| file | covers |
|---|---|
| `home-save.e2e.js`, `save-retry.e2e.js` | process, results, auto-save; a lost save answer retried must not create a second recording or count minutes twice |
| `transcript.e2e.js`, `transcript-layout.e2e.js`, `export-ui.e2e.js` | the saved transcript: speaker edits, persistence, save failures, the layout never collapsing to a narrow column, export after corrections |
| `insights.e2e.js`, `create.e2e.js`, `study.e2e.js`, `srs.e2e.js`, `focus-review.e2e.js`, `exam.e2e.js` | Summary, Create groups, study results, spaced review, Focused Review, exam prep |
| `across.e2e.js`, `thunder.e2e.js`, `ai-limits.e2e.js` | Ask across recordings, features reached from another plan, what the usage limits show |
| `library.e2e.js` | list, search, rename, favourite (and rollback), folders, delete |
| `auth.e2e.js`, `recovery.e2e.js`, `captcha.e2e.js`, `account-deletion.e2e.js`, `pending-privacy.e2e.js` | sign-in flows, password reset, Turnstile, deleting an account, the transcript parked for "sign in to save" |
| `billing.e2e.js`, `yearly.e2e.js` | pricing and account with payments unavailable, and yearly billing |
| `a11y.e2e.js`, `axe.e2e.js`, `layout.e2e.js`, `appearance.e2e.js` | keyboard access and names, an axe-core scan in both themes, phone-width overflow, Light / Dark / System |
| `inputs.e2e.js`, `model-cache.e2e.js` | file intake through the real decoder, the model cache in a real Cache Storage |
| `legal.e2e.js`, `security.e2e.js` | legal pages and their links; redirect targets and escaping |
| `decor-audit.js`, `edge-audit.js`, `edge-sweep.js` | visual audits: leftover decoration, thin edges, pills, gradient boxes |
| `cpu-only-drive.mjs` | a Node script that drives a production build in a GPU-less, two-core Chrome and times sentence clicks |

Two things to know: unreadable files fall back to FFmpeg, whose worker does not run under the Vite dev server, so the
"refused file" cases in `inputs.e2e.js` need a production build behind a static server; and `account-deletion.e2e.js`
deletes the mock account, so it runs last on a fresh harness.

## How this differs from `npm test`

| | `npm test` (`tests/`) | browser suite (`qa/e2e/`) |
|---|---|---|
| runs in | Node, with stand-ins ([stand-ins.md](stand-ins.md)) | a real browser page on the harness |
| started by | CI and every commit | a person, before a release |
| needs | nothing | `node_modules`, a browser, the harness on a port |
| covers | logic, server code, wiring | what a person sees and does |

The database side has its own suites, described in [sql-test-suites.md](sql-test-suites.md).
