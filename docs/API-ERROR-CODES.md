# Error codes

Every serverless function answers a failure with JSON `{ error: <code>, message: <text> }` (plus `details` where the
page can act on it, for example which recordings are gone) and an HTTP status. The `message` is written for the person
reading it (it says whether anything was used or charged); the `error` code is what the pages branch on. Read from `server/ai/*.js`, `server/billing/*.js`, `server/http.js`, `server/entitlements.js`,
`server/db.js` and `api/*.js`; the status is the one used where the code is thrown. Where a code is thrown with more
than one status, the common one is listed. `tests/api-error-codes-doc-test.mjs` keeps this list complete.

Functions: [api/README.md](api/README.md). Plan gating: [modules/entitlements.md](modules/entitlements.md).

## Sign-in and request shape
| code | status | meaning |
|---|---|---|
| `unauthorized` | 401 | no token, or the session has expired |
| `recovery_session` | 403 | the token is a password-reset session; finish resetting the password and sign in again |
| `method_not_allowed` | 405 | the function takes `POST` (Ask and billing check this themselves) |
| `bad_request` | 400 (413 for an oversized body) | missing or invalid input: not JSON, unknown action, bad id, question too long, and so on |
| `too_many` | 400 | more recordings chosen than the tool allows ([across.md](api/across.md)) |
| `too_large` | 413 | the Stripe webhook body is over its size limit ([stripe-webhook.md](api/stripe-webhook.md)) |

## Server set-up
| code | status | meaning |
|---|---|---|
| `not_configured` | 503 | accounts or the AI key are not set on this server |
| `billing_not_configured` | 503 | the Stripe key is missing or is not an `sk_`/`rk_` test or live key |
| `bad_origin` | 400 | billing was asked from a site it is not allowed on |
| `db_error` | 500 | a database call failed ("Couldn't …") |

## AI tools
| code | status | meaning |
|---|---|---|
| `not_found` | 404 | the recording (or saved item) does not exist or is not the caller's |
| `empty` | 422 | the transcript or selection has no text to work with |
| `too_long` | 422 (502 when the model's answer was cut off) | the text is over the size limit, or the model's answer was cut off |
| `stale` | 409 | the transcript changed after the quiz was written |
| `limit` | 409 | a quiz already holds the most practice questions it can |
| `needs_maps` | 409 | recordings in a combined guide need their own study guide first (the response lists which) |
| `busy` | 429 | another Across question or guide for this person is still running |
| `refused` | 502 (the default) | the model declined to analyse this content |
| `plan_required` | 403 | the feature is not in the person's plan (the response names the plan that has it) |
| `plan_unavailable` | 503 | the plan could not be checked, so nothing is allowed ([modules/entitlements.md](modules/entitlements.md)) |
| `quota_exceeded` | 429 | the plan's monthly AI budget is used; the message says when it renews |
| `rate_limited` | 429 | too many AI actions in the last hour; the message says how long to wait |
| `ai_paused` | 503 | the service-wide daily breaker has paused AI tools for a few hours |
| `ai_unavailable` | 503 | the limits could not be checked; nothing was used |

## Billing
| code | status | meaning |
|---|---|---|
| `payments_unavailable` | 503 | paid plans are not switched on (or not for this account); nothing was charged |
| `plans_unavailable` | 503 | the plan catalogue could not be loaded |
| `status_unavailable` | 503 | the signed-in person's plan could not be loaded |
| `bad_plan` | 400 | the plan is not Flash, Bolt or Thunder |
| `bad_interval` | 400 | the interval is not monthly or yearly |
| `already_on_plan` | 409 | the subscription already has that price |
| `intro_unavailable` | 503 | the introductory price (Stripe coupon) is not available; nothing was charged |
| `no_billing_account` | 404 | the person has no billing to manage yet |
| `live_account` | 409 | test payments were asked for an account with real billing |
| `deletion_unavailable` | 503 | account deletion is not switched on in the database; nothing was deleted |
| `deletion_failed` | 503 | the account could not be deleted (the message says whether a subscription was already canceled) |

## When no code was thrown
Failures that were not raised with a code of their own are answered with a fallback, and the message never echoes
internals, tokens or provider text:

| code | status | meaning |
|---|---|---|
| `server_error` | 500 | an unexpected error in an AI function; only the error's class name is logged |
| `ai_error` | 502 | an AI error raised without a code (the default for the AI error type) |
| `billing_unavailable` | 502 | Stripe or the network failed during a billing call; nothing was charged |
| `processing_failed` | 500 | the Stripe webhook could not process an event; Stripe retries it |
