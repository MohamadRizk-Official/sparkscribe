# Finding code that no test runs

`npm test` is plain Node scripts, so there is no coverage tool in the project. Node can still report which functions ran:
set `NODE_V8_COVERAGE` and every script writes a V8 coverage file when it exits. A short script then lists the functions
that were never called by any test.

## Steps
1. Run the whole suite with coverage on:
   ```bash
   rm -rf /tmp/cov && NODE_V8_COVERAGE=/tmp/cov npm test
   ```
   (about 300 coverage files, one per test script). Run it from a clean checkout: some tests read the repository.
2. Save this as a script outside the repository, for example `/tmp/cov.mjs`, and run `node /tmp/cov.mjs`:
   ```js
   import { readdirSync, readFileSync } from 'node:fs';
   const root = 'file://' + process.cwd() + '/';
   const seen = new Map();
   for (const f of readdirSync('/tmp/cov')) {
     for (const r of JSON.parse(readFileSync('/tmp/cov/' + f)).result) {
       if (!r.url.startsWith(root) || r.url.includes('node_modules') || r.url.includes('/tests/')) continue;
       for (const fn of r.functions) {
         const key = `${r.url.slice(root.length)}:${fn.functionName}:${fn.ranges[0].startOffset}`;
         const cur = seen.get(key) || { file: r.url.slice(root.length), name: fn.functionName, called: false };
         if (fn.ranges[0].count > 0) cur.called = true;
         seen.set(key, cur);
       }
     }
   }
   const by = {};
   for (const o of seen.values()) if (!o.called && o.name) (by[o.file] ??= []).push(o.name);
   for (const [f, n] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) console.log(f, n.length, n.join(','));
   ```
   Each script's result lists every function it loaded; a function counts as covered if **any** script called it. Only
   named functions are listed, so arrow functions assigned to nothing are not.
3. Ignore what a test cannot reach (below), and write tests for the rest.

## What the list looks like
A run on the code base at the time of writing found these groups. None is a bug; they are the places where a test needs
more than Node alone.

| area | functions never called by a test | why |
|---|---|---|
| pages and widgets | `src/pages/*`, `src/main.js`, `src/mascot/*`, `src/electric/*`, `src/home/dashboard.js`, `src/library/dialogs.js`, `mountAccountMenu`, `createToolsUI`, `openExportDialog` | need a real DOM and a canvas or WebGL |
| audio decoding | `src/audio.js` (`decodeToMono16k`, `decodeWithFFmpeg`, …) | needs `AudioContext` or ffmpeg.wasm |
| the speech models | `embedClips`, `segmentChunks`, `collectVoices` in `src/engine/diarize.js`; `loadTiming` in `src/engine/word-timing.js`; `runSpeakerCheck` in `src/engine/speaker-check.js` | need ONNX Runtime and model files |
| browser captcha | the widget part of `src/lib/captcha.js` (`loadTurnstile`, `render`, `settle`, …) | needs Cloudflare Turnstile's script; the helpers around it are tested |
| IndexedDB event handlers | `onerror`, `onblocked`, `onversionchange` in `src/lib/audio-store.js` | error paths of a browser database |
| billing and Stripe | `syncSubscription`, `refundSubscription`, `ensureCustomer`, `liveSubscription` in `server/billing/service.js` | call Stripe |
| sentence timing | the worker plumbing inside `createSentenceTiming` (`ensureWorker`, `pump`, `clipFor`) | needs a worker and decoded audio |

`tests/server-db-across-and-plan-test.mjs`, `tests/billing-authorize-test.mjs` and `tests/billing-handle-event-test.mjs`
were written from this list; before them, `activeAi`, `settleAi`, `entitlements`, `saveAcross`, `listAcross`,
`acrossItemsFor`, `deleteAcross`, `transcriptionTitles`, `authorize` and `deleteAccount` were on it.

## Update: what changed since that list
Tests added after the table above now call these, so they no longer appear in a fresh run:

| code | test |
|---|---|
| `makeDialog`, `promptDialog`, `confirmDialog`, `confirmDeleteRecordings`, `toast`, `folderPicker`, `addRecordingsDialog` in `src/library/dialogs.js` | `tests/dialogs-make-confirm-test.mjs`, `tests/dialogs-prompt-test.mjs`, `tests/dialogs-delete-toast-test.mjs`, `tests/dialogs-folder-picker-test.mjs`, `tests/dialogs-add-recordings-test.mjs` |
| `attachSpeedMenu` (including the `outside` handler) in `src/electric/speed-menu.js` | `tests/speed-menu-test.mjs` |
| `saveQuestion` in `server/db.js` | `tests/server-db-save-question-test.mjs` |
| `has` in `src/engine/model-cache.js` | `tests/model-cache-has-test.mjs` |
| the default `duration` of `mountTransport` in `src/electric/transport.js` | `tests/transport-duration-fallback-test.mjs` |
| `relatedMaterialHtml`, `bindRelatedMaterial`, `sparkPulse` | `tests/related-material-html-test.mjs`, `tests/brand-spark-pulse-test.mjs` |

So "pages and widgets" in the table now means the page scripts, the mascot, the canvas parts of `src/electric/*` and the
dashboard, not the dialogs. Still open: `initialsOf` and `loadProfile` in `src/lib/account.js` (private; reached only
through `mountAccountMenu`), the helpers inside `src/engine/nemotron.js` (`byScoreDesc`, `frameScores`, `boost`,
`compress`), and the Stripe-calling functions in `server/billing/service.js`.

Two practical notes when you run the steps above:
- Some tests import a module with a query string (for example `src/lib/audio-store.js?case=1`) to get a fresh copy. The
  coverage URL then ends in `?case=1`, so strip anything after `?` before reading the file or you get `ENOENT`.
- In a sandbox where downloads from outside the package registry are blocked, `npm ci` can fail while installing
  `onnxruntime-node` (its install script fetches binaries). `npm ci --ignore-scripts` installs everything the tests use.

## Caveats
- For branches inside a function that was called, see [block-coverage.md](block-coverage.md).
- "Called" is not "checked": a function can run in a test that asserts nothing about it. Use the list to find holes, not
  to prove coverage.
- Branches inside a function are not shown. V8 can report them (`ranges` with `count: 0`), but mapping offsets back to
  lines is more work than it is worth here.
- Coverage files are written to the directory you name; keep it outside the repository.

## Update: 15 December 2026
More of the table is now reached, with the stand-ins described in [page-scripts-and-stand-ins.md](page-scripts-and-stand-ins.md):

| code | test |
|---|---|
| `decodeToMono16k` and the choice between the browser decoder and FFmpeg in `src/audio.js` (the FFmpeg conversion itself still needs a browser: its Node build is an empty module) | `tests/audio-decode-routing-test.mjs` |
| `decodeForTiming` in `src/lib/sentence-timing.js` (mixdown, clamping, size and memory limits) | `tests/sentence-timing-decode-test.mjs` |
| `openThunderDialog` in `src/electric/thunder.js` | `tests/thunder-dialog-test.mjs` |
| the page script `src/pages/callback.js`: error codes, unknown link types and reset tokens (the branches decided before a request is made) | `tests/auth-callback-page-test.mjs` |
| chunked and multi-line streams, the failure log line and the retry rules in `server/ai/anthropic.js` | `tests/anthropic-provider-edges-test.mjs` |

Still open from the table: the mascot, `src/electric/chrome.js` and `sound-wave.js`, `src/home/dashboard.js`, `src/main.js`, the rest of `src/pages/*` (sign-in `auth.js`, `transcript.js`, `eval.js`), `runSpeakerCheck` (it imports `onnxruntime-web` directly, so a test would need a module hook that swaps the package), and the private clustering and verification steps of `src/engine/diarize.js`, which are described in [../modules/speaker-detection-pipeline.md](../modules/speaker-detection-pipeline.md) but are not exported.

The generated-input tests added the same day are listed in [generated-input-tests.md](generated-input-tests.md).

## Update: 20 December 2026
A fresh run of the steps above (570 coverage files) shows `mountAmbient` in `src/electric/chrome.js` and the whole of `src/electric/sound-wave.js` now reached:

| code | test |
|---|---|
| `mountSoundWave`: mounting once, no WebGL, a failed link, reduced motion, resting conditions, the pixel-ratio cap and context loss, with the recording stand-in described in [webgl-stand-in.md](webgl-stand-in.md) | `tests/sound-wave-mount-test.mjs` |
| `mountAmbient`: the `.bg` layer is created once, hidden from screen readers, and the circuit is not drawn | `tests/electric-ambient-mount-test.mjs` |

Still never called by any test, and why it is fine for now:

| function | why |
|---|---|
| `runCurrents` in `src/electric/chrome.js` | parked behind `NO_CIRCUIT = true`: it is only reached if the circuit is switched back on |
| `fillCoverage`, `transcriptHeader` in `server/ai/service.js` | private. `fillCoverage` is the extra small call that gives core concepts without an item one more (study engine 2, only while time is left); the scripted provider never leaves concepts uncovered on this path. `transcriptHeader` is the header of an analysis that is not speaker-coded (`speakers` is null); the Create tools always pass speakers |
| `tfKeyOf` in `server/ai/studyrun.js` | private, and a random True/False fallback for a concept it cannot find |
| `esc`, `cardKind`, `groupByOwner` in `src/insights/tools.js`, `esc` in `src/home/exam.js` and `src/insights/export.js` | private helpers used when a page renders; `localGrade` and the plan builders next to them are covered |
| `accuracy/lab/diagnostics.mjs` (`fmt`, `talk`, `tally`) | developer report formatting |
| `qa/e2e/lib.js` (`$`, `$$`, `visible`, `feed`, `dbRows`, `harnessState`) | they run inside the browser suite, not under Node |

`npm ci` printed an `ECONNRESET` for `onnxruntime-node` in the sandbox this run used; `npm ci --ignore-scripts` (above) installed everything and the whole suite passed.
