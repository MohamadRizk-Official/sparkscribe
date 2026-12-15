# Testing page scripts and browser-only code in plain Node

Notes from adding `tests/auth-callback-page-test.mjs`, `tests/audio-decode-routing-test.mjs`,
`tests/sentence-timing-decode-test.mjs` and `tests/thunder-dialog-test.mjs`. They show how far plain Node can go with small stand-ins,
and where it stops. The general rules are in `docs/TESTING.md`; this page is about the awkward cases.

## A page script runs when it is imported
`src/pages/callback.js` ends with an `(async () => { … })()` that reads `location`, builds elements with `document.getElementById`
and redirects. There is no function to call, so the test sets the stand-ins and then imports the file, and the import *is* the run.

- Load it again for each case with a different query string on the import URL: `await import('../src/pages/callback.js?case=2')`.
  Node keeps one copy of a module per URL, so without the suffix the second case would not run anything.
- That only reloads the page script. Everything it imports (`supabase.js`, `account.js`, `recovery.js`) stays loaded from the first case.
- The script's work is `async`, so wait a moment (`await new Promise((r) => setTimeout(r, 20))`) before reading the result.
- Give `document.getElementById` a small object per element id the page uses: `classList.add/remove`, `textContent`, `href`, `focus`,
  `addEventListener`. Reading the objects afterwards says what the page showed.
- Keep to the branches that are decided before any request is made (error codes in the address, unknown link types, a malformed token).
  With `fetch` set to a function that throws, a test fails loudly if the page tries to reach the network.

## "Configured" or "not configured" is decided once
`import.meta.env` is rewritten by a module hook (`tests/vite-env-hook.mjs` makes it empty). A test that needs Supabase to read as
configured registers its own hook from a `data:` URL that substitutes a made-up address and key
(see `tests/account-session-configured-test.mjs`). Because `src/lib/supabase.js` is loaded once per process, one test file can
check only one of the two states. Put the other state in a second file.

## Browser objects that are only needed when a function is called
- `decodeForTiming` (`src/lib/sentence-timing.js`) needs `OfflineAudioContext` and `navigator.deviceMemory` only when it runs.
  A class with `decodeAudioData()` returning `{ length, numberOfChannels, getChannelData }` is enough to check the 16-bit
  mixdown, the clamping and the size and memory limits. `Math.round` rounds halves up, so `-0.5 * 32767` becomes `-16383`
  while `0.5 * 32767` becomes `16384`.
- `decodeToMono16k` (`src/audio.js`) uses `document.createElement('audio')` for the duration probe, `URL.createObjectURL`,
  `window.AudioContext` and `OfflineAudioContext`. With those faked, the choice between the browser decoder and FFmpeg can be
  tested without any audio.
- `openThunderDialog` (`src/electric/thunder.js`) builds a `<dialog>` through `makeDialog`. The same stand-in as
  `tests/dialogs-make-confirm-test.mjs` (a `querySelector` that hands back one recorder per selector) lets the test read the
  HTML string, click Not now and see the dialog close.

## FFmpeg does not load in Node
`@ffmpeg/ffmpeg` has a `node` export that points at an empty module which throws "ffmpeg.wasm does not support nodejs". So a call to
`decodeToMono16k` that reaches the FFmpeg path always ends in an error under Node. That is useful: the test can tell the paths apart
by what did not happen (no `decodeAudioData` call, no "Decoding audio…" status) instead of mocking the converter. It also means the
conversion itself (the `-vn -ac 1 -ar 16000 -f f32le` run) cannot be tested here.

## Things that keep the process alive
A test that imports something with a timer, an open handle or a worker may not exit by itself. Finish with `process.exit(0)` after the
last `console.log` (as `tests/auth-callback-page-test.mjs` does) rather than leaving `npm test` waiting.

## Replacing timers
`globalThis.setTimeout = (fn) => realSetTimeout(fn, 0)` skips a fixed pause such as the 1.5 s retry wait in `server/ai/anthropic.js`
(`tests/anthropic-provider-edges-test.mjs`). Put the real one back at the end of the file.

## What still needs a browser
Anything that draws (`src/mascot/mascot.js`, `src/electric/sound-wave.js`, `src/electric/chrome.js`), the whole of `src/main.js`,
and the speaker engine internals in `src/engine/diarize.js` that are not exported (`clusterVoices`, `labelVoices`).
`src/engine/speaker-check.js` imports `onnxruntime-web` directly, so a test would need a module hook that swaps that package for a
stand-in. Nothing in `tests/` does that yet.
