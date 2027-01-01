# Testing guide

Tests are plain Node scripts in `tests/`, using `node:assert/strict`. There is no test runner or framework.

## Running
```
npm ci --ignore-scripts   # if a dependency's install script needs network access you don't have
npm test                  # runs every script in order, stops at the first failure
node tests/srs-test.mjs   # or one script on its own
```
`npm test` is a long `&&` chain in `package.json`: **a new test file must be appended to it**, or CI never runs it.
`npm run test:sql` runs the database tests under `qa/sql/` separately.

## Style used in the existing tests
- First comment line says which module is covered.
- Import with `await import(new URL('../src/...', import.meta.url).href)`.
- A small helper such as `ok(cond, msg)` asserts, counts and prints `ok - <message>`; the last line prints `N checks passed`.
- Messages describe behaviour, not implementation (`'a "close" short answer counts as right'`).
- Prefer deterministic inputs. When randomness is part of the feature (shuffle), assert a property (it is a permutation), not an exact order.

## What can be tested under plain Node
Pure modules with no browser or Supabase imports: most of `src/engine/`, `src/insights/`, and helpers in `src/lib/`
that don't import `supabase.js`. Modules that touch `document` at load time, or load `@huggingface/transformers` /
`onnxruntime-web`, need a browser, a stub, or a split into a pure file first.

### Modules that read `import.meta.env`
`src/lib/supabase.js` and `src/lib/captcha.js` read Vite's `import.meta.env`, which plain Node does not have, so anything
importing them (`account.js`, `library.js`, `transcripts.js`, `prefs.js`, `recovery.js`, `home/exam.js`, …) fails to load.
`tests/vite-env-hook.mjs` is a small Node module hook that rewrites `import.meta.env` to an empty object in files under `src/`.
Register it at the top of a test, **before** importing the module:

```js
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);
const T = await import(new URL('../src/lib/transcripts.js', import.meta.url).href);
```

With no env values, Supabase reads as "not configured" and Turnstile as off, so only the pure helpers are worth testing this way
(`tests/exam-plan-test.mjs`, `account-helpers-test.mjs`, `transcripts-helpers-test.mjs`, `library-helpers-test.mjs`,
`prefs-test.mjs`, `captcha-test.mjs`). Browser globals a module uses (`localStorage`, `location`, `window`, `document`) are
stood in for by small objects set on `globalThis` before the import. Still not testable this way: `align-worker.js` and
`worker.js` (they load the speech models).

## Other things that load in plain Node
- **Scripts and the accuracy lab.** Modules under `scripts/` and `accuracy/lab/` that export plain functions can be imported directly (`tests/stripe-permissions-helpers-test.mjs`, `tests/lab-reference-test.mjs`, `tests/lab-metrics-parts-test.mjs`). Importing `scripts/stripe-permissions.mjs` needs no Stripe package; `scripts/stripe-setup.mjs` does, so install dependencies first (`npm ci --ignore-scripts` is enough).
- **Server prompt builders** (`server/ai/study.js`, `studymap.js`, `studyrun.js`, `across.js`) are pure functions returning strings or objects. Assert the parts other code depends on (the count ceiling, the settings fallbacks, the rule text that carries a guarantee), not the whole prompt, so wording can still be improved.
- **Browser globals the module needs only at call time.** `src/mascot/bus.js` touches `window` and `sessionStorage` inside `try`; its test loads it with neither set, then sets small stand-ins (`tests/mascot-bus-test.mjs`). Note that Node re-throws an exception from an event listener asynchronously, so a "listener that throws" case cannot be asserted the way it can in a browser.
- **Factories that start workers lazily.** `createSentenceTiming` (`src/lib/sentence-timing.js`) only creates its worker when timing is enabled; in Node timing is off, so the stored-timings and fallback paths can be tested (`tests/sentence-timing-test.mjs`).
- **Float32 pose data.** Values stored in a `Float32Array` (the mascot's poses) are not equal to the JavaScript number they were set from; compare with a small tolerance.
- **Stand-in model sessions.** `nemotronDiarize` (`src/engine/nemotron.js`) takes its ONNX sessions and `ort` as arguments, so `tests/nemotron-diarize-stub-test.mjs` passes small objects whose `run()` returns a chosen logit pattern and checks the segments that come out. The front end (`nemotronFeatures`) is pure; give it a synthetic mel matrix where each row reads one FFT bin and the result can be checked by hand (`tests/nemotron-features-test.mjs`). The same idea works for any module that receives its model as a parameter.
- **Safety properties over a list of hostile inputs.** `tests/answer-format-safety-test.mjs` does not compare whole HTML strings; it lists tags and attributes the renderer may produce, runs many malicious or malformed model answers through it and checks that nothing outside the list appears. Prefer this for anything that turns untrusted text into markup.
- **Floating-point boundaries.** A rule such as "a gap of at most 0.05 s" cannot be tested with `1.05 - 1`, which is `0.05000000000000004`. Test with values clearly on either side of the limit (`tests/continuation-edges-test.mjs`).
- **Files the app builds.** Check what is inside, not that something came out. A `.docx` is a zip: open it with `jszip` (it arrives with `docx`) and read `word/document.xml` (`tests/export-docx-contents-test.mjs`). A jsPDF file written with the built-in fonts keeps its text as plain `(text) Tj` strings, so a regular expression over the bytes read as `latin1` gives the lines in order, and `/Type /Page` counts the pages (`tests/export-pdf-layout-test.mjs`). The bullet appears as `\x95` there, because the built-in fonts use Windows-1252.

## Pinning values on purpose
A few tests pin exact values because other things depend on them: the draft-instruction fingerprint in
`tool-settings-test.mjs` (changing it orphans stored drafts) and the course tone for a known id in
`course-tone-test.mjs`. If one fails, decide whether the change was intended before editing the test.

## Stand-ins used by the browser-leaning tests
Several `src/lib/` modules import the Supabase client or read `location` / `localStorage`. The existing tests handle that in three ways:
- `register('./vite-env-hook.mjs', import.meta.url)` before the dynamic `import()` makes `import.meta.env` readable in plain Node (no keys, so Supabase reads as "not configured" and no data call is made). Example: `tests/recovery-age-test.mjs`.
- `globalThis.location = new URL('https://www.spark-scribe.com/library?view=all')` stands in for the site origin where a module builds or checks URLs (`tests/account-redirect-edges-test.mjs`).
- `globalThis.localStorage = { getItem, setItem, removeItem }` backed by a `Map` (or no-ops) stands in for storage (`tests/transcripts-format-edges-test.mjs`).

A function that uses `location.pathname` as a default argument throws `ReferenceError` when called without that argument in Node: pass the argument explicitly in the test.

For page scripts that run when they are imported, audio decoding, dialogs and other awkward cases, see [testing/page-scripts-and-stand-ins.md](testing/page-scripts-and-stand-ins.md).

## Edge-case files
Some modules have a second file named `<topic>-edges-test.mjs` (or a name that says what it adds, such as `tool-settings-keys-test.mjs`) next to the first test. These add boundary inputs (empty, null, negative, over-limit, hostile) without touching the original file. Each starts with a comment that names the module and the behaviour covered, and is listed at the end of the `test` script like any other.

When a new assertion fails because of a genuine app bug, don't weaken the test: leave the assertion out and describe the behaviour in `docs/FOUND-ISSUES.md` (what the code says, what happens, a reproduction, the impact), as was done for the dropped-citation space.

## Repository checks
Two tests look at the repository itself rather than at app code:
- `tests/test-script-wiring-test.mjs` fails if a `tests/*-test.mjs` file is missing from the `test` script in `package.json`, is listed twice, or is listed but does not exist.
- `tests/module-docs-links-test.mjs` fails if a guide in `docs/modules/` is not linked from its README, or names a `src/`, `server/` or `tests/` file that does not exist, or links to a guide that does not exist. Rename a file and this tells you which guide to update.

## Module guides
Short explanations of tested modules are in `docs/modules/`.

## Finding the test for a module
[testing/test-index.md](testing/test-index.md) lists every test script with the first line of what it covers.
Tests that build many inputs and check a rule over all of them: [testing/generated-input-tests.md](testing/generated-input-tests.md).
Running the `api/` handlers after sign-in with no network (streaming, saved results, plans, Stripe on a local server): [testing/api-end-to-end.md](testing/api-end-to-end.md).

### Every page in `docs/testing/`
| page | read it when |
|---|---|
| [stand-ins.md](testing/stand-ins.md) | a module talks to Supabase, `fetch` or the DOM and you need a fake of the outside world |
| [page-scripts-and-stand-ins.md](testing/page-scripts-and-stand-ins.md) | a page script runs when imported, or code needs audio, dialogs or a worker that Node does not have |
| [indexeddb-stand-in.md](testing/indexeddb-stand-in.md) | code uses the browser database (`src/lib/audio-store.js`) |
| [scripted-ai.md](testing/scripted-ai.md) | you are testing a study or notes step that asks a model for work, without a network |
| [api-end-to-end.md](testing/api-end-to-end.md) | you are testing an `api/` handler after sign-in |
| [billing-server-tests.md](testing/billing-server-tests.md) | you are testing `server/billing/service.js` without Stripe or a database |
| [generated-input-tests.md](testing/generated-input-tests.md) | you want a rule checked over many generated inputs |
| [repo-checks.md](testing/repo-checks.md) | a link, page, migration or secret check fails and you need to know what it looks at |
| [finding-untested-code.md](testing/finding-untested-code.md) and [block-coverage.md](testing/block-coverage.md) | you want to find functions or lines no test runs |
| [qa-folder-map.md](testing/qa-folder-map.md) | you want to know what is in `qa/` and which of it `npm test` covers |
| [browser-e2e-suite.md](testing/browser-e2e-suite.md) | you want to run or write a browser suite on the QA harness (`qa/e2e/`, `qa/harness/`) |
| [sql-test-suites.md](testing/sql-test-suites.md) | you want to check a database rule on an isolated Postgres (`npm run test:sql`) |
| [ai-evaluation-scripts.md](testing/ai-evaluation-scripts.md) | you want to measure the real model's flashcards, quizzes or grounding (`qa/ai-eval/`, `qa/ai-real/`) |
| [docs-drift-checks.md](testing/docs-drift-checks.md) | a guide-versus-code check fails, or you are changing a number, name or limit a guide quotes |
| [function-coverage-scan-2026-12-29.md](testing/function-coverage-scan-2026-12-29.md) | you want to know which functions no test calls and why they are left |
| [cli-script-tests.md](testing/cli-script-tests.md) | you want to test a command-line script in `accuracy/` that exports nothing |
| [sweep-tests.md](testing/sweep-tests.md) | you want a check that covers everything of one kind, including what is added later |
| [test-index.md](testing/test-index.md) | you want the test for a module, or must add a row for a new test file |

## Accuracy tools (not part of `npm test`)
The recording-based accuracy measurements are separate from the unit tests and need local audio. Guides:
`docs/ACCURACY-SCRIPTS.md` (the command-line scripts), `docs/ACCURACY-LAB-METRICS.md` (the speaker-detection metrics) and
`docs/ACCURACY-TEST-RECORDINGS.md` (the generated regression and synthetic recordings). The evidence behind the
October 2026 speaker-engine decision is in `docs/ACCURACY-RESEARCH-SPEAKER.md`.
