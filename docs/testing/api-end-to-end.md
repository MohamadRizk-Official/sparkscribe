# Testing the /api handlers end to end

The handlers in `api/` do three things in a row: check who is calling, read the request, and call into `server/`. The
tests that stop after the first two steps (`tests/api-method-guards-test.mjs`, `tests/api-input-validation-test.mjs`) use
a `fetch` that fails on anything but sign-in. To test what comes **after** sign-in (streaming, saved results, plan
limits) there are two ways to give a handler a signed-in user and a database without any network.

## 1. The development harness hook (for `ask`, `tools`, `insights`, `across`)
`authenticate()` in `server/http.js` accepts a stand-in user and store only when **all** of these hold: `VERCEL` is not
set, `SPARKSCRIBE_DEV_HARNESS=1`, `globalThis.__sparkscribeDevHarness` exists, and the request carries the header
`x-dev-harness: 1`. (`tests/http-authenticate-test.mjs` checks that each condition is needed.) A test sets that up with
the in-memory store from `tests/memory-store.mjs`:

```js
import { memoryStore } from './memory-store.mjs';
process.env.SPARKSCRIBE_DEV_HARNESS = '1';
process.env.AI_PROVIDER = 'mock';                       // the mock provider: no key, no cost (never honoured in production)
const db = memoryStore();
globalThis.__sparkscribeDevHarness = { context: () => ({ user: { id: USER_ID }, db }) };
db.seed({ id: T, title: '…', segments: [{ s: 0, e: 9, sp: 'Speaker 1', t: '…' }] });
const handler = (await import('../api/ask.js')).default;
await handler({ method: 'POST', url: '/api/ask', headers: { 'x-dev-harness': '1' }, body: { … } }, res);
```

Notes that save time:
- **The response object** needs `setHeader`, `write`, `end` (and `flushHeaders` where the handler streams). Keep `statusCode`,
  `headers` and `body` on it and read them back. For Server-Sent Events, split `body` on a blank line and read each
  block's `event:` and `data:` lines.
- **Plans.** `db.plan = 'free' | 'flash' | 'bolt' | 'thunder'` changes what `entitlements()` returns, so the Thunder-only
  actions (`/api/across` ask and guide) can be tried both ways in one file.
- **Stored results.** `db.seedArtifact({ transcription_id, kind, settings_key, content })` puts a stored Create result in
  place (a quiz to grade, a study map to reuse) without generating it. `db._a`, `db._i` and `db._t` are the raw lists.
- **Mock timing.** The mock provider waits 400 ms per call so streaming looks real; a test that makes many calls is
  slow in proportion, so make the calls that matter.
- **Logging.** The server logs `[ai-usage] {...}` lines and the billing code `[billing] {...}`; silence `console.log` and
  `console.error` around the handler call so the `ok - …` lines stay readable.
- **A failure after the stream began** is an `event: error` block with status 200, because the headers have already gone.
  Only failures before the first byte (bad method, bad id, plan not allowed) are plain JSON with a status code.

Examples: `tests/api-harness-flow-test.mjs` (ask, insights, tools), `tests/api-across-flow-test.mjs`,
`tests/api-grade-flow-test.mjs`.

## 2. Supabase as a `fetch` stand-in, Stripe as a local HTTP server (for `billing`, `stripe-webhook`)
The billing handlers verify the caller with Supabase's own `/auth/v1/user` and read plans and subscription rows through
the Supabase client, so they cannot use the harness hook. Instead:
- Replace `globalThis.fetch` with a function that answers by path: `/auth/v1/user` → a user, `/rest/v1/billing_plans` →
  the plan list, `/rest/v1/rpc/<name>` → whatever that database function should return, and throws for anything else.
- Start `http.createServer` on `127.0.0.1` port 0 and set `STRIPE_API_HOST=127.0.0.1:<port>`; `getStripe()` then sends every
  Stripe SDK call there (never honoured on Vercel). The server records each request (`method`, `path`, form fields) and
  answers with the JSON the test needs. Nested form fields arrive flattened, e.g. `line_items[0][price]`.
- Set the key and switches the service reads: `STRIPE_SECRET_KEY=sk_test_…`, `BILLING_PAYMENTS_ENABLED=1`,
  `STRIPE_<PLAN>_PRICE_ID`, `BILLING_DB_SECRET`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Delete every `STRIPE_*`,
  `BILLING_*` and `VERCEL*` variable first so the developer's own environment cannot leak in.
- For the webhook, sign the body yourself: `t=<now>,v1=<hex HMAC-SHA256 of "<t>.<body>" with the webhook secret>`.

Examples: `tests/billing-api-flow-test.mjs`, `tests/stripe-webhook-signed-test.mjs`, and the service-level tests listed in
[../modules/billing-service.md](../modules/billing-service.md).
