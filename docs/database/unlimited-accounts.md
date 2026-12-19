# Unlimited accounts: the owner-kept list

Read from `supabase/migrations/20261027100000_unlimited_accounts.sql`. Rollback:
`supabase/proposed/rollback/20261027100000_unlimited_accounts.down.sql`. Isolated-database test:
`qa/sql/unlimited-accounts.test.mjs`. Plans and prices: [four-tier-plans.md](four-tier-plans.md).

An unlimited account behaves like a Thunder customer (every Thunder feature, Thunder shown as the plan, the normal
dashboard and meters) but its transcription time and AI use never run out, and it never pays. The list is kept by the
owner and added to **by SQL only**; the migration adds no rows, so no account details live in the repository. With the
list empty, nothing changes for anyone.

## The list
`private.unlimited_accounts(user_id uuid primary key -> auth.users on delete cascade, note text <= 200 chars, added_at)`.
It lives in the `private` schema and all rights are revoked from `public`, `anon` and `authenticated`, so nobody can
read or change it through the API, not even the accounts on it. Deleting the account removes its row.

`private.is_unlimited(p_user uuid) -> boolean` is `stable security definer` with an empty `search_path`, and is
likewise not executable by `public`, `anon` or `authenticated`. Every change below is a branch on this function, which
is false for everyone not on the list.

## What changes for a listed account
Four existing functions are replaced (same signatures, grants and security) and one is read:

| function | change for a listed account |
|---|---|
| `private.entitlement` | the plan becomes `thunder` (name, features and the allowance the meter shows). A real subscription keeps its own period, renewal and Manage Billing; without one the status reads `active` and the period is the calendar month |
| `private.on_transcription_insert` | the save-time quota check is skipped. Usage is **still recorded**, so the meter shows real use |
| `public.billing_status` | `enforced` is false (the server never refuses a recording for time) and a new `unlimited` flag says so |
| `public.ai_reserve` | no per-plan hourly limit and no monthly AI budget; their spend is left out of the service-wide 24-hour breaker, so heavy testing cannot pause the AI for paying customers |

The 1,000-actions-an-hour flood ceiling in `ai_reserve` still applies to everyone, listed or not, so direct calls
cannot flood the usage ledger.

If the `thunder` plan row were missing, the entitlement keeps the plan it computed rather than failing.

## Rollback
The down script restores the four functions exactly as they were (from the yearly billing, phase 6 billing and AI
usage limits migrations) and then drops the list and its helper. Listed accounts go back to their real plan (Free
unless they pay); their usage rows stay as recorded.
