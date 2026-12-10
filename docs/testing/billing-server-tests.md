# How the billing server is tested

`server/billing/service.js` is tested without Stripe and without a database. Every test below stops before any Stripe
call, or never reaches one, and says so in its first comment. The shared ideas are in [stand-ins.md](stand-ins.md); this
page lists what each billing test stands in for and the traps that come with it.

| test | what it covers | stand-ins |
|---|---|---|
| `tests/billing-service-guards-test.mjs` | `getStatus`, `createCheckout`, `createPortal`, `scheduledChange` refuse early (no key, payments off, bad interval) | a fake `sb` with `rpc` and `from` |
| `tests/billing-authorize-test.mjs` | `authorize`: remaining time, the one-second tolerance, `too_long` vs `limit_reached`, upgrade suggestion, length validation | a fake `sb.rpc('billing_status')` and a `fetch` that answers the plan catalogue |
| `tests/billing-delete-account-test.mjs` | `deleteAccount` for an account with no Stripe customer: sign-in check first, failure messages, the `DELETE` confirmation | a fake `sb` that records the order of calls |
| `tests/billing-handle-event-test.mjs` | `handleEvent`: other mode, other scope, duplicates, unknown types, final refusals | a `fetch` that answers `/rpc/<function>` and records the bodies |
| `tests/billing-plans-lookup-test.mjs` | `loadPlans`, `planForPrice`, the older-database retry | a `fetch` that answers PostgREST |
| `tests/billing-handler-guards-test.mjs`, `tests/stripe-webhook-guards-test.mjs` | the HTTP handlers' checks before the service is called | a fake request and response |

## Two kinds of database stand-in
`server/billing/service.js` talks to the database in two ways, so there are two stand-ins:

1. **The signed-in user's client (`sb`)**, passed into `getStatus`, `authorize`, `createCheckout` and `deleteAccount`.
   Hand the function a small object: `{ rpc: async (name, args) => ({ data, error }) }`, plus `from(table)` with
   `select/eq/maybeSingle` when the code reads a table. Record the calls in an array if the order matters (the
   account-deletion test does).
2. **The server's own client (`billingDb()` and `loadPlans()`)**, built inside `server/billing/config.js` with
   `createClient`. It cannot be handed in, so the test replaces `globalThis.fetch`. A call to
   `db.call('billing_event_begin', args)` arrives as `POST <SUPABASE_URL>/rest/v1/rpc/billing_event_begin` with
   `{ p_secret, ...args }` as its JSON body; the stand-in reads the function name from the URL and answers with a JSON
   value. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `BILLING_DB_SECRET` at the top of the test: `billingDb()`
   refuses with `billing_not_configured` when any of them is missing, and a made-up address such as `http://db.invalid`
   guarantees nothing real can be reached even if the `fetch` stand-in were forgotten.

## Traps
- **Environment.** Billing reads `STRIPE_*` and `BILLING_*` variables. Delete them at the top of each test
  (`for (const k of Object.keys(process.env)) if (/^(STRIPE_|BILLING_)/.test(k)) delete process.env[k]`) so a developer's
  `.env.local` cannot change the result.
- **The plan cache.** `loadPlans()` keeps the catalogue for 60 seconds. Call `clearPlansCache()` (exported from
  `server/billing/config.js` for tests) before the first `authorize` in a test, or an earlier test's plans are used.
- **Log lines.** `billingLog` prints `[billing] {...}` through `console.log`. The tests wrap the call and drop lines that
  start with `[billing]`, so a passing run prints only `ok - ...` lines.
- **Test mode, not live.** `isLiveMode()` is true only for `sk_live_` / `rk_live_` keys. The `handleEvent` test sets a
  fake `sk_test_` key, so a `livemode: true` event is "the other mode" and is ignored without touching the database.
- **Never pass a real key.** Fake keys are built in the test (`'sk_test_' + 'a'.repeat(24)`); `tests/secrets-hygiene-test.mjs`
  fails the suite if something that looks like a real key is committed.

## What is not covered here
Paths that call Stripe (`createCheckout` after the guards, `syncSubscription`, `refundSubscription`, `stopOrphan`,
cancelling subscriptions during account deletion) need a Stripe stand-in or a real test-mode account. The latter is what
`scripts/stripe-test-flows.mjs` and `scripts/billing-check.mjs` do; see [../modules/stripe-test-flows.md](../modules/stripe-test-flows.md)
and [../modules/billing-check.md](../modules/billing-check.md).
