# Finding lines no test runs (block coverage)

[finding-untested-code.md](finding-untested-code.md) lists **functions** that no test calls. That misses the more common
hole: a function that is called, but whose `catch` block, `if` branch or early return never runs. V8 also reports those, as
nested ranges with a count of 0. This page turns them into line numbers.

The idea is small: for each source file, mark every character that was executed in **any** test process, then print the
lines that are almost entirely unexecuted.

## Steps
1. Run the suite with coverage on, from a clean checkout, and write the files outside the repository:
   ```bash
   rm -rf /tmp/cov && NODE_V8_COVERAGE=/tmp/cov npm test
   ```
2. Save this as `/tmp/blk.mjs` (outside the repository) and run `node /tmp/blk.mjs` from the repository root:
   ```js
   import { readdirSync, readFileSync } from 'node:fs';
   const D = '/tmp/cov';
   const root = 'file://' + process.cwd() + '/';
   const cov = new Map();
   for (const f of readdirSync(D)) for (const r of JSON.parse(readFileSync(D + '/' + f)).result) {
     if (!r.url.startsWith(root) || r.url.includes('node_modules') || r.url.includes('/tests/')) continue;
     const u = r.url.slice(root.length).split('?')[0];          // some tests import a module with ?case=1
     let src; try { src = readFileSync(u, 'utf8'); } catch { continue; }
     let entry = cov.get(u);
     if (!entry) { entry = { src, hit: new Uint8Array(src.length) }; cov.set(u, entry); }
     const flags = new Uint8Array(src.length);
     // ranges are listed outer first; a nested range overrides the one around it
     for (const fn of r.functions) for (const rg of fn.ranges) flags.fill(rg.count > 0 ? 1 : 0, rg.startOffset, Math.min(rg.endOffset, src.length));
     for (let i = 0; i < flags.length; i++) if (flags[i]) entry.hit[i] = 1;   // covered in any process counts
   }
   for (const [u, { src, hit }] of cov) {
     if (!/^(src\/(lib|engine|insights)|server|api)\//.test(u)) continue;
     let off = 0; const miss = [];
     src.split('\n').forEach((line, i) => {
       const t = line.trim(); let total = 0, none = 0;
       for (let j = 0; j < line.length; j++) if (line[j] !== ' ') { total++; if (!hit[off + j]) none++; }
       off += line.length + 1;
       if (t && !t.startsWith('//') && total && none / total > 0.8) miss.push(i + 1);
     });
     if (miss.length) console.log(u, miss.length, miss.slice(0, 25).join(','));
   }
   ```
3. Read the lines it prints. A run of consecutive line numbers is usually one `catch`, one `if` branch or one function.

## Reading the result
- **A file with hundreds of lines** (`src/insights/tools.js`, `src/engine/diarize.js`) is mostly browser-only or model-only
  code (see the table in [finding-untested-code.md](finding-untested-code.md)); skip it.
- **A handful of lines inside a tested file** is the useful kind. Examples found this way: the part-by-part analysis of a
  very long recording in `server/ai/service.js`, the cache-hit and damaged-cache paths of `src/engine/fetch-model.js`,
  the account-sync branch of `src/lib/prefs.js` and the `AI_USAGE_LOG` file output in `server/ai/usage.js`. Each now has a
  test (`tests/long-recording-parts-test.mjs`, `tests/fetch-model-cache-test.mjs`, `tests/prefs-account-sync-test.mjs`,
  `tests/usage-log-file-test.mjs`).
- The threshold (more than 80% of the characters on a line unexecuted) hides lines that are only partly run, such as a
  ternary whose second arm never runs. Lower it to see those, and expect noise.

## Caveats
- Coverage URLs can end in a query string, so strip it before reading the file (the script does).
- It says a line ran, not that anything checked the result. Open the test before assuming a branch is verified.
- Keep `/tmp/cov` and the script out of the repository: some tests read the repository, and a stray file there can change
  what they see.

## Run of 2026-12-13: what was left in the pure server and library code
A run with the script above, ignoring the browser-only and model-only files from the table in
[finding-untested-code.md](finding-untested-code.md), left these places in code that plain Node can reach. The ones marked with a test
have one; the rest are listed so the next run starts from them.

| where | what was not run | now |
|---|---|---|
| `src/engine/speaker-words.js` `splitLine` | the loop that merges pieces shorter than `minWords` and rejoins neighbours of one person | `tests/speaker-words-split-merge-test.mjs` |
| `server/db.js` `settleAi` | the once-only warning when `AI_LIMITS_REQUIRED=1` and no secret is set | `tests/db-settle-secret-warning-test.mjs` |
| `server/ai/mock.js` | the `definitions`, `exam_points`, `meeting_recap`, `action_plan` and `study_guide` answers | `tests/mock-provider-task-shapes-test.mjs` |
| `server/ai/service.js` `generateDetailedSummary` | the whole function (a detailed summary through `generate`) | `tests/service-detailed-summary-test.mjs` |
| `server/ai/service.js` | the coverage pass `fillCoverage` that runs only while less than 150 s of the budget is used; the `prepareStudyMap` failure branch | not yet |
| `server/ai/studyrun.js` | trimming a quiz that came back with more items than asked for; the second check of items marked for re-checking | not yet |
| `server/ai/across.js` | the keyword-expansion call for recordings longer than 40 words; the failure branch of the combined guide | not yet |
| `server/db.js` `startArtifact` | the update of an existing, unchanged artifact row (compare-and-set on `updated_at`) | `tests/db-start-artifact-claim-test.mjs` |

The two files with the most unexecuted lines, `src/engine/diarize.js` and `server/billing/service.js`, are the model and
Stripe calls described in the other page; their pure helpers are tested.

## Run of 2026-12-14: what the last run's "not yet" rows became, and what is still open
Same script, same method. The rows left open on 2026-12-13 now have tests, and a second, larger gap was closed by running
the Stripe code against a local stand-in (see [../modules/billing-service.md](../modules/billing-service.md)) and the `/api`
handlers through the in-memory store (see [api-end-to-end.md](api-end-to-end.md)).

| where | what was not run | now |
|---|---|---|
| `server/ai/studyrun.js` | trimming a set that came back with more items than asked for (the spare concept goes first) | `tests/study-spares-trim-test.mjs` |
| `server/ai/studyrun.js` `followupQuestions` | the second check of a re-worded follow-up question | `tests/followup-recheck-test.mjs` |
| `server/ai/across.js` | the keyword-expansion call for selections of more than 40 lines | `tests/across-keywords-step-test.mjs` |
| `server/billing/service.js` | `createCheckout` (new subscriber, plan change, intro offer, yearly), `createPortal`, `scheduledChange`, the customer link, `handleEvent` for subscriptions, invoices, duplicates and orphans, relinking from metadata | `tests/billing-create-checkout-test.mjs`, `billing-plan-change-test.mjs`, `billing-customer-link-test.mjs`, `billing-webhook-sync-test.mjs`, `billing-relink-test.mjs` |
| `api/billing.js`, `api/stripe-webhook.js` | everything after sign-in or after the signature check | `tests/billing-api-flow-test.mjs`, `tests/stripe-webhook-signed-test.mjs` |
| `api/ask.js`, `api/insights.js`, `api/tools.js`, `api/across.js` | the streamed answer, the stored-result path, grading, saved history | `tests/api-harness-flow-test.mjs`, `tests/api-across-flow-test.mjs`, `tests/api-grade-flow-test.mjs` |
| `src/engine/nemotron.js` | the speaker cache on a recording longer than one 340-frame chunk | `tests/nemotron-long-recording-test.mjs` |
| `src/engine/decoding.js` | the timestamp grammar of `WhisperControl` | `tests/whisper-timestamp-rules-test.mjs` |
| `src/insights/export.js` | loading the PDF font from the site (`fetchPublicFont`) | `tests/export-pdf-default-font-test.mjs` |
| `server/ai/provider.js` | `getProvider` returning the real provider on production | `tests/provider-production-test.mjs` |
| `server/ai/mock.js` | the insights answers for the lecture, interview, podcast and voice-message types | `tests/mock-provider-insights-types-test.mjs` |
| `src/mascot/motion.js` | the walking and running cycle | `tests/mascot-gait-test.mjs` |

Still open after this run (lines are those the script printed):
- `server/ai/service.js` 318–326: `fillCoverage`, the extra pass that writes an item for each core concept that has none; it runs
  only while less than 150 s of the budget is used, so a test has to give the generator a recording with an uncovered core concept.
- `server/ai/across.js` 357–358: the failure branch of the combined study guide (the model call fails, the meter is closed with an error).
- `server/billing/service.js` 420–428: `deleteAccount` for an account that has a Stripe customer (cancel every unfinished subscription,
  then delete the account); the no-customer path is tested in `tests/billing-delete-account-test.mjs`.
- `server/ai/mock.js` 67–74: the quiz writer's deliberately flawed items for one study-map shape.
- `src/lib/metrics.js` 107 and `src/engine/nemotron-files.js` 24: one branch each (a pair the alignment skips; the local-override
  address for the fp16 model).
- Browser-only code, unchanged: `src/lib/account.js` `mountAccountMenu`, `src/pages/account.js`, `src/lib/sentence-timing.js` with timing on,
  `src/audio.js`, `src/electric/*`, `src/home/exam.js` rendering, `src/insights/tools.js` `createToolsUI`.

## Run of 2026-12-21: what a fresh run still leaves
Same script, same method, on a clean checkout (`npm ci --ignore-scripts`, then `NODE_V8_COVERAGE=… npm test`). Most of the
files the script prints are the browser-only and model-only ones named above (`src/insights/tools.js`, `src/engine/diarize.js`,
`src/lib/account.js`, `src/lib/sentence-timing.js`). In code that plain Node can reach, what was left and what it became:

| where | what was not run | now |
|---|---|---|
| `src/lib/quiz-sound.js` | an audio context that cannot be created, and a note that throws while playing | `tests/quiz-sound-failures-test.mjs` |
| `server/ai/service.js` | `loadTranscript` refusing a recording over the token ceiling (`too_long`), `getState` for a missing recording | `tests/service-transcript-limits-test.mjs` |
| `src/lib/metrics.js` | `speakerAttribution` with words the transcript dropped or invented | `tests/speaker-attribution-gaps-test.mjs` |
| `src/insights/export.js` | every block kind in the Word, PDF, text and Markdown builders; awkward subtitle cues | `tests/export-docx-contents-test.mjs`, `export-pdf-layout-test.mjs`, `export-text-markdown-blocks-test.mjs`, `export-subtitle-cues-test.mjs` |
| `api/tools.js` | an unknown or missing kind, `prepare` for a meeting, a settings list instead of an object | `tests/api-tools-request-guards-test.mjs` |

Still open (lines are those the script printed):
- `server/ai/service.js` 94–98, 318–331: `transcriptHeader` (a private helper, reached only through a model prompt) and the `fillCoverage` pass.
- `server/ai/service.js` 279, 376–383: the branches of `generateArtifact` and `prepareStudyMap` where another request already claimed the row (`startArtifact` returned nothing) or `startArtifact` throws.
- `server/ai/mock.js` 67–74, 88, 212, 273–276 and `server/ai/studyrun.js` 150, `server/ai/across.js` 223: deliberately flawed or rarely requested mock answers and one-line branches inside tested functions.
- `src/lib/prefs.js` 27, 40: the `catch` after a failed account update (the module reads as "not configured" under plain Node, so the branch cannot be reached).
- `src/lib/captcha.js` 119–122: the widget's `retry` when the Turnstile script has not loaded yet.
- `src/lib/related-material.js` 21–24, `src/lib/theme-toggle.js` 56, `src/engine/word-timing.js` 15–28 (`loadTiming`, which loads the speech model).

Not a gap: `jszip`, used by `tests/export-docx-contents-test.mjs` to open the `.docx`, is not a dependency of its own. It arrives with
`docx`, so a future `docx` that stops using it would need that test to read the package some other way.

## Run of 2026-12-31: what is left, and one branch that cannot run
Same script, same method, on a clean `main` (`npm ci`, then `NODE_V8_COVERAGE=/tmp/cov npm test`, all scripts passing). Apart from the
browser-only and model-only files named above, the script printed one or two lines each for these files in code plain Node can reach:

| where | lines printed | what they are |
|---|---|---|
| `server/ai/mock.js` | 88, 212 | the `episode_notes` answer and the closing `return {}` for a task the mock does not know |
| `src/lib/prefs.js` | 27, 40 | the `catch` after a failed account update (see the 2026-12-21 note: plain Node reads accounts as not configured) |
| `server/db.js` | 173 | the `console.error` after a failed `ai_settle` call |
| `server/ai/studyrun.js` | 150 | the fallback `Math.random()` pick when a concept has no slot in the shuffled true/false run |
| `server/ai/across.js` | 223 | the `<orientation>` block of the prompt (only for recordings with a stored digest) |
| `src/engine/fetch-model.js` | 43 | the `catch` for a cache entry that throws while being read |
| `src/engine/nemotron-files.js` | 24 | the `VITE_NEMOTRON_F16_BASE` override (set by Vite at build time, absent in Node) |
| `api/tools.js`, `api/billing.js`, `api/across.js` | 27–28, 48, 61 | the `followups` request, the `delete_account` confirmation check and the streamed-error reply; the guards are covered by `tests/api-input-validation-test.mjs` and `tests/billing-handler-guards-test.mjs`, so these lines are the wrapper statements around them |
| `src/lib/theme-toggle.js` | 56 | the `bar.appendChild(btn)` arm, used when there is no anchor to insert before |

### `fillCoverage` is not reachable any more
`server/ai/service.js` lines 318–331 (the coverage pass that writes a card or question for each core concept the first
call left without one) sit in the single-call branch of `generateArtifact`, guarded by `if (tool.itemsKey)`. Since the study
guide, flashcards and quiz moved to study engine 3 (`engine: STUDY_ENGINE_3` in `server/ai/tools.js`) they take the other
branch, through `studyItems` in `server/ai/studyrun.js`, and the only tools that list an `itemsKey` are those two. So no
current tool can enter the pass. `AI_MOCK_UNCOVERED=1` makes the mock leave concept `c1` out of the first call, but a
generation through `generateArtifact` ends with `core_uncovered: 0` and no `filled` count, because the engine-3 path covers
the concepts itself. Earlier pages list this as "not yet tested"; there is nothing to test until a tool with an `itemsKey`
runs on the single-call path again. `tests/tools-engine-routing-test.mjs` pins the routing, so a change that makes the pass
reachable will show up as a failing check there, and is the cue to write a test for the pass at the same time.

### Closed on 2027-01-01
Four of the lines in the 2026-12-31 table now have a script that runs them (no coverage run was repeated; each is a branch a
test now reaches by construction):

| where | closed by |
|---|---|
| `src/lib/theme-toggle.js` 56 (append when there is no anchor) | `tests/theme-toggle-append-fallback-test.mjs` |
| `server/ai/mock.js` 88 (`episode_notes`) | `tests/mock-provider-episode-notes-test.mjs` (the closing `return {}` on line 212 is still not run) |
| `server/ai/across.js` 223 (`<orientation>` block) | `tests/across-prompt-orientation-test.mjs`, which reads the prompt by wrapping the mock provider's `stream` |
| `server/db.js` 173 (`ai_settle` failure log) | `tests/db-settle-rpc-failure-test.mjs` |

Left as they were: the `prefs.js` account-update `catch`, the `studyrun.js` random fallback, the `fetch-model.js` cache-read `catch`
and the Vite-only `VITE_NEMOTRON_F16_BASE` override.
