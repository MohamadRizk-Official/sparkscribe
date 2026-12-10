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
   Each scripts's result lists every function it loaded; a function counts as covered if **any** script called it. Only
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

## Caveats
- "Called" is not "checked": a function can run in a test that asserts nothing about it. Use the list to find holes, not
  to prove coverage.
- Branches inside a function are not shown. V8 can report them (`ranges` with `count: 0`), but mapping offsets back to
  lines is more work than it is worth here.
- Coverage files are written to the directory you name; keep it outside the repository.
