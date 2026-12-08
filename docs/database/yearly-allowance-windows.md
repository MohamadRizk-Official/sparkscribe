# Yearly subscriptions: monthly allowance windows

Read from `supabase/migrations/20261017300000_yearly_billing.sql`. Rollback:
`supabase/proposed/rollback/20261017300000_yearly_billing.down.sql`. The price display rules are in
[../modules/billing-display.md](../modules/billing-display.md).

## The idea
A yearly subscriber pays once a year but gets the plan's normal allowance **every month** (and the plan's AI budget
every month, see [ai-usage-limits.md](ai-usage-limits.md)). So the "period" the database counts usage in is a
monthly **window** inside the yearly billing period, not the whole year.

## The yearly price column
`billing_plans.yearly_price_cents` is the price shown on the site. It must be positive when set, and a plan can have it
only if it is billed monthly and has a price above zero. The migration sets Flash 5900, Bolt 9900 and Thunder 14900
(cents). What is actually charged is the Stripe price the server picks; the $1 first month is monthly-only and the server
never adds that coupon to a yearly checkout.

## How the window is chosen (`private.entitlement`)
Only for a paid subscription whose billing period is **longer than 35 days**; monthly subscriptions and Free are
computed exactly as before.

1. Count whole months from the subscription period's start to now, as `k`.
2. Fix `k` so that `start + k months <= now < start + (k + 1) months`. The first guess comes from `age()`, which rounds
   oddly around month ends, so two loops move `k` up or down until the inequality holds.
3. The window is `start + k months` up to the **earlier** of `start + (k + 1) months` and the subscription's real end.
4. `period_kind` is `billing_month` (a monthly subscription keeps `billing`, Free keeps `calendar_month`).

Month arithmetic uses Postgres `make_interval(months => …)`, which clamps to the end of a shorter month. For a
subscription that starts on 31 January the windows are 31 Jan, 28 Feb (29 in a leap year), 31 Mar, and so on, each one
computed from the original start rather than from the previous window.

As for any paid plan, a period that has ended without a renewal webhook yet keeps counting: its end is pushed to one
second from now.

## What callers see
Everything that reads the entitlement uses the same windows: `billing_status`, the quota check when a transcription is
saved, the usage ledger's period columns and `ai_reserve`'s monthly AI budget. Usage rows are never rewritten; only
the way a period is chosen for new rows and for counting changed.

`billing_status()` gains two fields:

| field | meaning |
|---|---|
| `billingInterval` | `month` for a `billing` period, `year` for a `billing_month` window, otherwise null |
| `renewsAt` | when the subscription itself renews or ends (`current_period_end`); null on Free. `periodEnd` stays "when the allowance renews" |
