# The secret-gated `billing_*` functions

The four SQL functions the Stripe webhook and checkout code use to write billing state. Read from
`supabase/migrations/20261011000000_phase6_billing.sql` and `20261011010000_phase6_billing_hardening.sql`. The HTTP side
is [../api/stripe-webhook.md](../api/stripe-webhook.md).

## Who can call them
The webhook has no user session, so the calls arrive as the `anon` role. The migration first granted them to `anon`
and `authenticated`; the hardening migration then **revoked `authenticated`**, because signed-in users never need
them. Today they are callable by `anon` only, and every one starts with `private.check_billing_secret(p_secret)`,
which compares the SHA-256 of the secret with the hash stored in `private.billing_secrets` (name `server`). A missing
secret, a missing hash or a mismatch raises `forbidden` (error code `42501`). The plain secret is never stored.

## `billing_event_begin(secret, event_id, type, livemode)`
Makes event handling idempotent. It inserts the Stripe event id into `billing_events` and answers:

- `new`: the id was not seen before, **or** the row is stuck in `processing` or `error` for more than 5 minutes (the
  row is reset to `processing`), **or** the row ended in `error` (reset to `processing`, so Stripe's retry runs);
- `duplicate`: the event was already handled, or is still being handled and is younger than 5 minutes.

## `billing_event_finish(secret, event_id, result, detail, user, customer, subscription)`
Closes the audit row: `result` is cut to 40 characters, `detail` to 300, and the user, customer and subscription are
recorded with `processed_at`.

## `billing_link_customer(secret, user, customer, livemode)`
One Stripe customer per account.

- Raises `unknown_user` if the user does not exist, and `customer_belongs_to_another_user` if that customer id is
  already linked to someone else.
- Creates the user's `subscriptions` row if there is none and locks it.
- If a customer in the **same mode** is already linked, returns that customer id unchanged.
- Otherwise links the given customer. When it comes from the **other mode** (test vs live) the stored subscription
  is forgotten as well: plan back to `free`, status `inactive`.

## `billing_apply_subscription(secret, customer, meta_user, subscription, status, plan, price, livemode, period…, cancel…)`
Stores a subscription's state as Stripe reports it, for the user already linked to the customer.

- Unknown customer: `unknown_customer`. Subscription metadata that names a different user: `user_mismatch`. A mode
  that differs from the linked customer's: `mode_mismatch`.
- A stale event cannot overwrite a newer one: if the stored subscription is a different one that still grants access
  (`active`, `trialing`, `past_due`) and the incoming one does not, nothing changes and the user id is returned.
- A plan that is null, or not a `billing_plans` row with a billing interval, is stored as `free`: the price is kept
  but grants nothing.
- Otherwise the subscription id, status, plan, price, period, cancel flags and `synced_at` are written.

## What no signed-in user can do
Users can read their own `subscriptions` row but never write plan, status or Stripe ids; the only write paths are these
four functions and they need the server's secret.
