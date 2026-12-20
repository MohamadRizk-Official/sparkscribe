# Testing code that talks to Supabase, fetch or the DOM

Most of SparkScribe's pure logic is tested by importing the module and calling it. Modules that talk to Supabase, call
`fetch` or touch the page need a *stand-in* for the outside world. The tests below use three, all plain Node, with no
test framework and no network.

## 1. Make `supabase.js` "configured" (module hook)

`src/lib/supabase.js` reads Vite's `import.meta.env`, which Node does not have. `tests/vite-env-hook.mjs` rewrites it to
an empty object, so Supabase reads as **not configured** (this is what `tests/prefs-test.mjs` and others use).

To test the code that runs when Supabase **is** configured, a test registers its own small hook as a `data:` URL, which
rewrites `import.meta.env` to a made-up address instead:

```js
import { register } from 'node:module';
const hook = `export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (url.includes('/src/') && r.format === 'module' && r.source) {
    const env = '({NEXT_PUBLIC_SUPABASE_URL:"http://db.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"})';
    return { ...r, source: String(r.source).replace(/import\\.meta\\.env/g, env) };
  }
  return r;
}`;
register('data:text/javascript,' + encodeURIComponent(hook));   // before importing anything from src/
```

`.invalid` is a reserved top-level domain, so even a stand-in that were forgotten cannot reach a real server.

## 2. Replace `fetch`

The Supabase client, `/api/...` calls and Stripe-style requests all go through `globalThis.fetch`. A test replaces it with
a function that records the request and returns a canned `Response`:

```js
const sent = [];
let reply = () => ({ status: 200, body: [] });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url), 'http://app.invalid');
  sent.push({ method: init.method || 'GET', path: u.pathname, query: u.searchParams, body: init.body ? JSON.parse(init.body) : null });
  const r = reply();
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
};
```

What the tests then assert on is the *request*: the Supabase REST path (`/rest/v1/transcriptions`), the method (`PATCH`,
`DELETE`), PostgREST filters in the query string (`id=eq.t1`, `id=in.(a,b)`), and the JSON body. Changing the reply per
test (`reply = () => ({ status: 409, body: { code: '23505' } })`) exercises each error branch.

Streamed answers (server-sent events) are faked with a `ReadableStream` whose chunks can be split mid-event; see
`tests/insights-api-calls-test.mjs`.

## 3. Be signed in

Outside a browser the Supabase client keeps its session in memory. A test signs in by handing it a token:

```js
await supabase.auth.setSession({ access_token: token, refresh_token: 'r' });
```

The token only has to be three dot-separated base64url parts whose payload has `exp` in the future (and `amr` when a
test cares about the sign-in method, as in `tests/recovery-guard-test.mjs`). The client checks it with `/auth/v1/user`,
which the `fetch` stand-in answers. Call `supabase.auth.signOut({ scope: 'local' })` to test the signed-out path.

After signing in, clear the recorded requests (`sent.length = 0`) so the sign-in lookup does not count as a call under test.

## 4. Fake just enough DOM

`tests/speaker-names-dom-test.mjs` shows the smallest useful DOM stand-in: elements as plain objects with `children`,
`parentElement` and a `closest(selector)` that understands the handful of selectors the code uses, a
`document.createTreeWalker` that walks them, and `NodeFilter` constants. Prefer this to adding a DOM library; if a function
needs more than this, split its logic into a pure function first.

### Dialogs, menus and toasts

The modules that build `<dialog>` sheets, popup menus and the toast (`src/library/dialogs.js`, `src/electric/speed-menu.js`,
`src/lib/details-pop.js`) only need a few members of an element, so each test defines them in a small factory instead of
using a DOM library. What has worked, and where to copy it from:

- **`document.createElement` returns a factory object.** For `<dialog>` give it `open`, `showModal()`, `close()`, `remove()`
  and `addEventListener(type, fn)` that stores the handler in `listeners[type]`; then a test can call
  `dlg.listeners.cancel({ preventDefault() {} })` for Esc, or `dlg.listeners.click({ target: dlg })` for a backdrop click
  (`tests/dialogs-make-confirm-test.mjs`).
- **`querySelector(selector)` creates and remembers a part per selector.** `parts[selector] ||= { listeners: {}, value: '',
  disabled: false, … }` gives the code its inputs and buttons, and the test reaches the same object by the same selector
  (`d.parts['[data-act=cancel]'].listeners.click()`, `tests/dialogs-prompt-test.mjs`).
- **Keep the markup the code writes.** `innerHTML` is just a string here, so tests assert on it (escaped titles, the
  `btn-danger` class, button labels). Where the code reads parts of it back (the speed menu's `data-r` buttons, the
  recordings list), `tests/speed-menu-test.mjs` and `tests/dialogs-add-recordings-test.mjs` show a setter that parses the
  string into item objects.
- **Replace `setTimeout` before importing the module** when it delays removal or hides a toast
  (`globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); … }`), then call the stored function to "let time pass".
  `clearTimeout` can be replaced the same way to see that an earlier timer was cancelled (`tests/dialogs-delete-toast-test.mjs`).
- **Modules that import `supabase.js` need the module hook** from section 1 (`register('./vite-env-hook.mjs', import.meta.url)`),
  even when the function under test never calls the database: importing `src/library/dialogs.js` loads `src/lib/library.js`.
- **Await a tick for work started on open** (`await new Promise((r) => setImmediate(r))`): the recordings list loads
  through promises after the dialog is built.

## 5. Fake a worker's browser globals, a speech model or a database

Some modules only run inside the transcription worker or on the server. They can still be tested by handing them small
objects with the same shape:

- **`self.navigator.gpu`** (`src/engine/gpu-device.js`, `tests/gpu-device-test.mjs`): set `globalThis.self = { navigator: { gpu: { requestAdapter: async () => adapter } } }`
  where `adapter` has `features`, `limits` and `requestDevice(opts)`. The test then checks what was asked of the adapter.
  Assign `globalThis.self` before each case; the module reads it on every call, never at load time. Note that without any
  `self` the function throws a `ReferenceError`: it is meant for a worker.
- **A speech model** (`src/engine/word-timing.js`, `tests/word-timing-test.mjs`): `timeClip` takes `{ processor, model, vocab }`.
  A processor that returns its input and a model that returns `{ logits: { type, dims: [1, frames, V], data } }` is enough:
  build `data` so one token has a high score in each 20 ms frame, and check where the words land. A `type: 'float16'`
  object with a `to()` method covers the half-precision path.
- **`Request`, `Response` and `TransformStream`** (`cloudflare/worker.mjs`, `tests/cloudflare-worker-test.mjs`): Node 22 has all
  three, so the Worker adapter is exercised with real ones and a fake handler `async (req, res) => { … }`. Pass a `ctx`
  of `{ waitUntil }` and an `env` of `{ ASSETS: { fetch } }`.
- **The server database** (`server/ai/across.js`, `tests/across-status-test.mjs`): an object with just the methods the code
  calls (`getTranscription`, `listInsights`, `listArtifacts`), each returning plain rows. A method that throws shows how
  the code treats missing stored results.

## Do not

- Do not point a stand-in at a real hostname, and never put a real key or token in a test.
- Do not leave timers running: a test that creates a Supabase client should still exit by itself (the existing ones do).
- Do not change `src/` just to make something testable; if a real bug shows up, write it up in `docs/FOUND-ISSUES.md`.

## Where these are used

| Test | Covers |
|---|---|
| `tests/billing-plans-lookup-test.mjs` | server plan catalogue, cache, price → plan lookup |
| `tests/http-authenticate-test.mjs` | server `authenticate` (token check, recovery sessions, origin header) |
| `tests/library-data-calls-test.mjs` | Library queries, paging, folders, course exams |
| `tests/transcripts-data-calls-test.mjs` | saving (with retry safety), updating, deleting, the sign-in hand-off |
| `tests/billing-client-calls-test.mjs` | browser billing calls and error shaping |
| `tests/account-actions-test.mjs` | account deletion, sign-out, consent, email change |
| `tests/insights-api-calls-test.mjs` | browser calls to `/api/insights`, `/api/ask`, `/api/across`, `/api/tools` |
| `tests/recovery-guard-test.mjs` | ending sessions and guarding password-reset sessions |
| `tests/speaker-names-dom-test.mjs` | renaming speakers in rendered results |
| `tests/gpu-device-test.mjs` | the worker's own GPU device request |
| `tests/word-timing-test.mjs` | word times from stand-in speech-model scores |
| `tests/cloudflare-worker-test.mjs` | the Cloudflare Worker's request and response adapter |
| `tests/across-status-test.mjs` | the across-recordings status, with a stand-in database |

## Four small habits that keep these tests reliable
- **End a test that creates the real Supabase client with `process.exit(0)`.** The client keeps timers open (token refresh),
  so Node waits instead of exiting after the last check. `tests/account-session-configured-test.mjs` and
  `tests/prefs-account-sync-test.mjs` do this; without it `npm test` hangs on the test.
- **Capture the usage log instead of letting it print.** `server/ai/usage.js` writes `[ai-usage] {json}` lines with
  `console.log`. Replace `console.log` for the duration of the run, parse the lines that start with `[ai-usage] `, and
  restore it in a `finally`. The lines are also the cheapest way to count model calls (`tests/long-recording-parts-test.mjs`).
- **Move the clock by replacing `Date.now`, and put it back.** Code that gives up after a time budget (the study checks stop
  at 200 and 240 seconds) can be tested without waiting: start the run with an old `started`, or let the scripted `call`
  swap in a later `Date.now` and restore it afterwards (`tests/study-recheck-paths-test.mjs`).
- **Silence expected warnings.** Production code logs `console.warn` for failures it recovers from (`[study] recheck
  failed`). Replace `console.warn` with an empty function in the test and restore it, so a green run has no alarming output.

See also [indexeddb-stand-in.md](indexeddb-stand-in.md) for the in-memory IndexedDB used by `tests/audio-store-idb-test.mjs`.

See also [scripted-ai.md](scripted-ai.md) for scripting the AI `call` used by the study and notes code.

See also [webgl-stand-in.md](webgl-stand-in.md) for the recording WebGL context used by `tests/sound-wave-mount-test.mjs`.
