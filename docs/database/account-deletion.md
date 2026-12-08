# Account deletion in the database (`delete_my_account`)

Read from `supabase/migrations/20261012110000_account_deletion.sql`. Rollback:
`supabase/proposed/rollback/20261012110000_account_deletion.down.sql`. The server and browser side is in
[../modules/account-actions.md](../modules/account-actions.md) and [../api/billing.md](../api/billing.md).

## The sequence
The browser asks the server (`POST /api/billing` with `action: "delete_account"`). The server then:

1. asks `public.account_deletion_check()` whether the person signed in recently;
2. cancels the account's Stripe subscriptions immediately;
3. calls `public.delete_my_account('DELETE')` as the signed-in user.

## Guards (all enforced in SQL, not in the browser)
| guard | what happens when it fails |
|---|---|
| signed in | raises `not signed in` (error code `42501`) |
| the typed confirmation is exactly `DELETE` | raises `type DELETE to confirm` (`22023`) |
| a recent sign-in | returns `{ deleted: false, reason: 'reauth' }` |
| no paid subscription left charging | returns `{ deleted: false, reason: 'subscription' }` |

**Recent sign-in.** `private.recently_signed_in()` reads the `amr` claim of the token, which Supabase fills with one
entry per sign-in, each with a timestamp. Only an actual sign-in counts (password, one-time code, magic link, OAuth,
TOTP, phone, SSO, web3, WebAuthn or recovery); a token refresh, sign-up or email change does not. The newest such
entry must be under 10 minutes old. The browser asks for the password again just before the call.

**Subscription.** Deletion is refused when the account has a plan other than `free` in a billing state that would keep
charging (`active`, `trialing`, `past_due`, `unpaid`, `incomplete` or `paused`) and it is not already set to cancel at
the end of the period.

`public.account_deletion_check()` runs the same sign-in check and returns `{ ready: true }` or
`{ ready: false, reason: 'reauth' }`.

## What goes, what stays
Deleting the `auth.users` row removes everything the person owns through `ON DELETE CASCADE`: profile, transcriptions
and their text and lines, insights, artifacts, questions, folders and items, usage, subscriptions and the AI usage
ledger, plus Supabase's own identities, sessions and tokens. The project holds no storage buckets.

Kept on purpose:
- `billing_events` rows: the Stripe event log needed for accounting and disputes. They have no foreign key and hold
  only a pseudonymous user id.
- One row in `private.account_deletions`: user id, time and the Stripe customer id (if any), so the server can delete
  the Stripe customer later and set `stripe_cleaned_at`. No email, no content. The table is closed to every client
  role (`revoke all`).

## Not undoable
There is no soft delete. On Supabase's Free plan there are no restorable backups, so the deletion is final.

## Who may call it
Both functions are `security definer` with an empty `search_path`, revoked from `public` and `anon`, granted to
`authenticated`.
