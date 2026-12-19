# AI limits by plan

The starting rows of `public.ai_plan_limits`, read from `supabase/migrations/20261012100000_ai_usage_limits.sql` and
`20261016100000_four_tier.sql`. How the limits are applied is in [ai-usage-limits.md](ai-usage-limits.md); the plans
themselves are in [four-tier-plans.md](four-tier-plans.md). The numbers can be changed with an `UPDATE` (no deploy),
so the table in the database is the truth; this page records what the migrations seed, and
`tests/ai-limits-seeds-test.mjs` checks those seeds (rising with the tier, a modest share of the price).

| plan | actions an hour | model-cost budget per period | price | budget as a share of the price |
|---|---|---|---|---|
| `free` | 20 | $0.15 | $0 | not applicable |
| `flash` | 60 | $0.75 | $5.99 | 12.5% |
| `bolt` | 120 | $1.50 | $9.99 | 15% |
| `thunder` | 240 | $3.00 | $14.99 | 20% |
| `plus`, `pro` (retired, outside the lineup) | 120, 240 | $1.50, $3.50 | | |

`monthly_budget_microusd` is in millionths of a dollar (1,000,000 = $1.00). The budget is counted per billing period
(for a yearly subscription, per allowance month), against the real cost of finished actions where it is known and the
estimate otherwise; failed actions do not count.

## Rules that hold for every row
- Both numbers are positive (a `check` on the table).
- Limits rise with the tier: each plan allows more actions and more budget than the one below it.
- A plan without a row of its own gets the `free` limits, never none.
- Every plan's hourly limit is far below the always-on ceiling of 1,000 actions an hour that `ai_reserve` applies to
  everyone, including [unlimited accounts](unlimited-accounts.md).
- `ai_plan_limits` can be read by signed-in users and is not writable from the browser.

## Related switches
The limits only refuse requests while `billing_settings.enforce_ai_limits` is true; until then actions are still
recorded so the meters show real use. The service-wide daily breaker (`ai_daily_budget_microusd`, default $5 a day,
null switches it off) is separate and applies to everyone except unlimited accounts.
