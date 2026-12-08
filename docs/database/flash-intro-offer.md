# Flash introductory offer: eligibility and redemption

Read from `supabase/migrations/20261017100000_flash_intro.sql`. Rollback:
`supabase/proposed/rollback/20261017100000_flash_intro.down.sql`. The offer is a Stripe coupon applied by the server at
Checkout (`server/billing/service.js`); the browser can never ask for it. The tables below only decide **who may have
it** and **record that it was used**. Plan prices: [four-tier-plans.md](four-tier-plans.md).

## Two private tables
Both are in the `private` schema, closed to `public`, `anon` and `authenticated`, hold ids and timestamps only, and go
away with the account (`on delete cascade`). Both are kept **per Stripe mode**, so a test-mode purchase never affects
live eligibility.

| table | key | set when |
|---|---|---|
| `private.billing_paid_history` | `(user_id, livemode)` | Stripe first reports a subscription of a paid plan as `active`, `trialing` or `past_due` (inside `billing_apply_subscription`). Stores `first_plan` and `first_paid_at` |
| `private.billing_promotions` | `(user_id, promo, livemode)` | a Checkout that carried the offer completes (the webhook). `promo` must match `^[a-z0-9_]{1,40}$`; session and subscription ids are cut to 120 characters |

A first payment that is declined never reaches the paid states, so that customer stays eligible. Opening or abandoning
Checkout consumes nothing.

## Who is eligible (`private.intro_eligible(user, livemode, promo = 'flash_intro')`)
True only when **all** of these hold:

- the user id is not null;
- no `billing_paid_history` row for that user and mode;
- no `billing_promotions` row for that user, promo and mode;
- a backstop for subscriptions stored before the history table existed: no subscription row in that mode with a plan
  other than `free`, a Stripe subscription id, and a status of `active`, `trialing`, `past_due`, `canceled`,
  `unpaid` or `paused`.

`billing_status()` returns the result to the signed-in user as `introEligible` (the only change to that function in
this migration).

## Redeeming (`billing_promo_redeem`)
`billing_promo_redeem(secret, user, promo, livemode, session, subscription)` is server-only (secret-gated, granted to
`anon` because the webhook has no session). It raises `unknown_user` for a user that does not exist, then inserts the
promotion row and answers:

- `redeemed` the first time;
- `already` on any repeat. A second discounted subscription is therefore a duplicate, which the webhook cancels and
  refunds.

## `billing_apply_subscription` change
Same function as described in [billing-webhook-functions.md](billing-webhook-functions.md), with one addition: when the
stored plan is not `free` and the status is `active`, `trialing` or `past_due`, a `billing_paid_history` row is
inserted (once per user and mode). Execute rights are revoked from `authenticated` again after the function is replaced.
