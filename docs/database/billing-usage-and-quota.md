# Usage ledger, billable seconds and the quota trigger

Read from `supabase/migrations/20261011000000_phase6_billing.sql` (the plan list it seeds was changed by later
migrations: see [../DATABASE-MIGRATIONS.md](../DATABASE-MIGRATIONS.md)). The server-side view of the same rules is in
[../modules/entitlements.md](../modules/entitlements.md).

## The usage ledger (`public.usage`)
One row per saved transcription, written by a database trigger at the moment the transcription is saved.

- `seconds` is exact (`numeric(12, 3)`, never negative); `plan` and the billing period are recorded with the row.
- `transcription_id` has **no foreign key and a unique index**: deleting a recording keeps its usage, and a retried
  save cannot count the same recording twice (`on conflict (transcription_id) do nothing`).
- Rows are immutable: an update trigger (`private.usage_immutable`) raises `usage rows cannot be changed`.
- Signed-in users can read their own rows and nothing else.
- Counting starts at `billing_settings.metering_starts_at`. While it is null nothing counts (`used_seconds` is 0).
  Existing recordings are never counted retroactively.

## Billable seconds (`private.billable_seconds`)
Transcription runs on the person's device, so the length is client-reported. The billed length is the **longest** of:

1. the reported `duration_seconds`;
2. the end time (`e`) of the last line in `segments`: only well-formed numbers count, so a malformed value can never
   make a save fail;
3. a floor from the word count: words divided by 4 (nobody speaks faster than about four words a second). Words are
   counted from the lines' `t` text when `segments` is an array, or from the transcript text otherwise.

The result is capped at 360,000 seconds (100 hours). The cross-checks only make under-reporting harder; they do not
measure the audio.

## Who counts as paid (`private.entitlement`)
The one place that decides a user's plan, period and remaining time. A subscription grants its plan only when all of
these hold; otherwise the user is on the default (Free) plan:

- its `livemode` matches `billing_settings.stripe_livemode` (test subscriptions stop counting once live is on);
- `status` is `active`, `trialing` or `past_due` (Stripe is still retrying the payment);
- the plan is not `free`, and both period dates are set;
- `current_period_end` is no older than two days (a small grace if a renewal webhook is late);
- the plan exists in `billing_plans`.

Paid users are counted over their **billing period**. A period that ended without a renewal webhook yet keeps
counting from its start and its end is pushed to one second from now. Free users are counted over the **calendar
month in UTC**. Statuses such as `unpaid`, `canceled`, `incomplete`, `incomplete_expired` and `paused` fall back to Free.

Other fields: `cancel_at_period_end` is only true for a paid subscription, `has_billing_account` needs a Stripe
customer in the current mode, and `payment_problem` is true for `past_due`, `unpaid` or `incomplete` in the current mode.

## The quota check on save (`private.on_transcription_insert`)
A `before insert` trigger on `public.transcriptions`:

1. works out the billable seconds;
2. takes an advisory lock per user, so two saves at once cannot both slip under the limit;
3. reads the entitlement;
4. if the quota is enforced and `used + new > allowance + 1`, raises `quota_exceeded` (error code `P0001`). The
   `detail` is JSON with `plan`, `remainingSeconds` and `requestedSeconds`. The one-second slack avoids refusing a
   save by rounding;
5. otherwise inserts the usage row.

**Is the quota enforced?** `private.quota_enforced()` is true when `billing_settings.enforce_quota` is on. Before
that it is true only for requests whose `Origin` header is in `billing_settings.enforce_origins`, which is how a
Preview deployment can enforce while Production (sharing the same database) does not.

## A saved recording cannot grow
A second trigger (`transcriptions_lock_duration`, on updates of `duration_seconds` or `segments`) raises
`recording_length_locked` when the new billable length is more than one second above the larger of what was billed and
the old length. Otherwise a short recording could be saved and then made longer without ever being counted.

## What the browser may ask
`public.billing_status()` returns the signed-in user's own plan, status, allowance, used and remaining seconds,
period, cancel and payment flags, and whether the quota is enforced. It takes no user id and raises `not signed in`
without a session.
