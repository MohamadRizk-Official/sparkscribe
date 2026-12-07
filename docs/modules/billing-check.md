# Payment readiness check (`scripts/billing-check.mjs`)

A **read-only** command that answers one question: is this Stripe configuration (test or LIVE) consistent with the plans the
site shows? It prints only ids, amounts and ✓ / ✗, **never a key or secret**. Run it before turning payments on; it is step 6
of the live-payments runbook (`docs/launch/25-live-payments.md`). It needs live Stripe and Supabase access, so no test runs it.

```
node scripts/billing-check.mjs [--env <file>] [--webhook-url https://<host>/api/stripe-webhook]
```
- `--env` is a dotenv-style file (default `.env.local`). Real environment variables **override** the file.
- `--webhook-url` turns on the webhook endpoint checks; without it the script says the endpoint was not checked.
- Exit code `0` when every check passes, `1` when any ✗ was printed (or the Stripe key is unusable).

## Variables it reads
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_<PLAN>_PRICE_ID` and `STRIPE_<PLAN>_YEARLY_PRICE_ID` for each paid plan,
`STRIPE_<PLAN>_INTRO_COUPON` (plans with an intro price), `STRIPE_PORTAL_CONFIGURATION_ID`, the `BILLING_*` / `VITE_PAID_PLANS`
switches, and the public Supabase URL and publishable key (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
used to read the plan table. See [../ENVIRONMENT-VARIABLES.md](../ENVIRONMENT-VARIABLES.md).

## What is checked, in order
1. **The key**: must look like `sk_`/`rk_` + `test`/`live`; otherwise the script stops. It reports the mode (test or LIVE,
   restricted or not).
2. **The account**: can take charges; in LIVE also payouts enabled. It reports the business name and whether a support email is
   set. A restricted key that may not read the account (HTTP 403) is not a failure: readiness is then proven by the Checkout
   probe in `stripe-live-setup`.
3. **The plans** are read from `billing_plans` (rows with a tier, in tier order). Exactly **three paid plans** must exist.
4. **Per paid plan**, for the monthly price and (if the plan has a yearly price) the yearly one:
   - the environment variable is set and looks like `price_…`;
   - the price exists in this Stripe account;
   - it is active, and amount, currency and interval match the database exactly, with an interval count of 1;
   - monthly and yearly prices sit on the **same product**;
   - an intro price (Flash) needs its coupon: valid, `amount_off` = price − intro price, same currency, duration `once`, and
     applying to that plan's product only.
5. **Customer Portal**: the configuration is active; lets customers switch between every plan, monthly and yearly; cancellation
   ends **at period end**; card update and invoice history are on; in LIVE it also links the Terms and the Privacy Policy.
6. **Webhook** (with `--webhook-url`): the secret looks like `whsec_…`; an endpoint exists for that URL, is enabled, sends every
   event the server handles, and its API version matches the server's Stripe library.
7. **Switches** (reported only, never required): `BILLING_PAYMENTS_ENABLED`, `VITE_PAID_PLANS` and, for LIVE,
   `BILLING_LIVE_APPROVED`. Turning them on is a separate, deliberate step (see [billing-config.md](billing-config.md)).

## Events the server must receive
`checkout.session.completed`, `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`, `invoice.paid`,
`invoice.payment_failed`, `invoice.payment_action_required`. The same list is what [../api/stripe-webhook.md](../api/stripe-webhook.md)
describes.

## Not checkable by API
Yearly renewal reminder emails (Stripe Dashboard → Settings → Billing → Subscriptions and emails). The script says so; confirm one
arrives using a test clock.
