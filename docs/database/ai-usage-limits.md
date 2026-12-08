# AI usage limits in the database (`ai_reserve` and `ai_settle`)

How the per-user AI limits work, read from `supabase/migrations/20261012100000_ai_usage_limits.sql`. The migration's
own header has the design reasons; this page walks through the order of the checks. The server side that calls these
functions is described in [../modules/ai-usage.md](../modules/ai-usage.md). Rollback:
`supabase/proposed/rollback/20261012100000_ai_usage_limits.down.sql`.

## Why the limit lives in Postgres
The server talks to Postgres as the signed-in user, so anything the server can write, the browser could write too.
A limit kept in ordinary rows could be reset or dodged. So:

- `public.ai_usage` is an append-only ledger. Signed-in users can **read** their own rows (`ai_usage: read own`) and
  have no insert, update or delete grants.
- `public.ai_reserve()` is the only way a row is added.
- `public.ai_settle()` is the only way a row is finished, and it needs the server-only secret.
- Rows disappear only with the account (`on delete cascade` on `user_id`).

## Tables and columns
| table | what it holds |
|---|---|
| `ai_plan_limits` | one row per plan: `actions_per_hour` and `monthly_budget_microusd` (1,000,000 = $1.00 of model cost). Readable by signed-in users, not writable |
| `ai_usage` | one row per AI action: `feature` (at most 80 characters), `status` (`reserved`, `done` or `failed`), `estimate_microusd`, `cost_microusd`, token counts, `created_at`, `settled_at` |
| `billing_settings` (two new columns) | `enforce_ai_limits` (default false) and `ai_daily_budget_microusd` (default 5,000,000 = $5 a day, null switches the breaker off) |

Starting limits (changed with an `UPDATE`, no deploy): `free` 20 actions an hour and $0.15 a month, `plus` 120 and
$1.50, `pro` 240 and $3.50. A plan with no row of its own gets the `free` limits, never none.

## What `ai_reserve(p_feature, p_estimate_microusd, p_secret)` does
It never takes a user id: it uses `auth.uid()` and raises `not signed in` (error code `42501`) without one. A feature
name that is empty or longer than 80 characters raises `bad feature` (`22023`).

1. **Trust the estimate only with the secret.** The estimate counts only when `p_secret` matches the stored server
   secret hash, and is then clamped to 0 – 250,000 micro-dollars ($0.25) per action. A direct API call counts as an
   action with a zero estimate, so nobody can fill the service-wide total and pause the AI for everyone.
2. **Serialise per user.** A transaction-level advisory lock keyed on the user id makes concurrent requests queue.
3. **Count.** Actions in the last hour, and spend in the current billing period (real cost where known, else the
   estimate; failed actions do not count towards the month).
4. **Hard hourly ceiling (always on).** 1,000 actions in an hour returns `{ allowed: false, reason: 'hourly',
   limit: 1000, retry_after_s: 3600 }`, enforced or not.
5. **Service-wide breaker (always on while set).** If the last 24 hours of spend, across all users, plus this
   estimate would pass `ai_daily_budget_microusd`, it returns `{ allowed: false, reason: 'paused' }`.
6. **Unknown limits refuse when enforced.** If limits are enforced but the plan or period cannot be determined, it
   returns `reason: 'unavailable'` rather than running unmetered.
7. **Plan limits, only when enforced.** The hourly plan limit returns `reason: 'hourly'` with a `retry_after_s`
   worked out from the oldest action still inside the window; the monthly budget returns `reason: 'monthly'` with
   `period_end`.
8. **Reserve.** Otherwise a `reserved` row is inserted and the result is `{ allowed: true, id, enforced, plan,
   hour_used, hour_limit, spent_microusd, budget_microusd }`.

## When limits are "enforced"
`private.ai_limits_enforced()` is true when `billing_settings.enforce_ai_limits` is on. Before that, it is true only
for requests whose origin is listed in `billing_settings.enforce_origins` (for example a Preview deployment). The
origin comes from the `x-sparkscribe-origin` header the server sets from its own deployment, with the browser's
`Origin` as a fallback; the fallback can only add enforcement, never remove it. Applying the migration changes
nothing for users until the switch is turned on.

## What `ai_settle(p_secret, p_id, p_ok, p_input_tokens, p_output_tokens, p_cost_microusd)` does
Checks the server secret (`private.check_billing_secret`), then updates the caller's own `reserved` row to `done` or
`failed`, storing token counts and the real cost (negative or null values become 0) and setting `settled_at`. A
failed call keeps its row and cost, still counts towards the hourly limit and the service-wide total, but not towards
the user's monthly allowance: users are not charged for failures. A row that is already settled, or belongs to
someone else, is left alone.

## Who may call what
Both functions are `security definer` with a pinned `search_path`, revoked from `public` and `anon`, and granted to
`authenticated` only. `tests/migrations-definer-test.mjs` checks the pinned `search_path` for every such function.
