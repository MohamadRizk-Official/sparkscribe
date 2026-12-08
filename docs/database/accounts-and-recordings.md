# Accounts and saved recordings: tables, privileges and policies

Read from `supabase/migrations/20261007200000_phase1_accounts.sql`, with the columns later migrations added. The Account
page side is [../modules/account-page.md](../modules/account-page.md).

## Security model
- Every table has row-level security; policies only match rows where `user_id` (or `id` for profiles) equals
  `auth.uid()`.
- The browser never chooses `user_id`: it defaults to `auth.uid()` and is not in any insert or update grant.
  `tests/migrations-column-grants-test.mjs` checks this for every migration.
- Table privileges are revoked from `anon` and `authenticated` first, then only the needed ones are granted back
  (defence in depth on top of RLS). Signed-out visitors (`anon`) have no access to any of these tables.
- `usage` and `subscriptions` are read-only for signed-in users; writes come only from trusted server code (see
  [billing-webhook-functions.md](billing-webhook-functions.md) and [billing-usage-and-quota.md](billing-usage-and-quota.md)).

## Tables
| table | what it holds | what a signed-in user may do |
|---|---|---|
| `profiles` | one row per account: email, display name, avatar. Created by the database itself | read own; update `display_name` and `avatar_url` only |
| `transcriptions` | a saved recording: title (1 – 300 characters), status, duration, language, recording type, transcript text | read and delete own; insert and update a fixed list of columns (below) |
| `usage` | the usage ledger | read own |
| `subscriptions` | Stripe-synchronised plan state | read own |

**Columns on `transcriptions` a user may write.** At first `title`, `status`, `duration_seconds`, `language`,
`recording_type`, `transcript_text`. Later migrations added `segments` (line-level text), `is_favorite` and
`last_opened_at` (updates only) and `id` (insert only, so a retried save is not duplicated; see
[launch-integrity.md](launch-integrity.md)). `user_id`, `content_version` and `created_at` are never writable.
`status` is one of `queued`, `processing`, `completed` or `failed`; the default is `completed`.

## Profile creation
`public.handle_new_user()` runs after every insert on `auth.users` and creates the profile with the email, the display
name (`full_name`, else `name`, from the sign-up metadata) and the avatar. Doing it in the database means a closed
browser tab cannot skip it, and `on conflict (id) do nothing` makes it safe to run twice. Like `set_updated_at()` it is
a trigger-only function: `execute` is revoked from everyone, so it cannot be called directly.

## `updated_at`
`public.set_updated_at()` keeps `updated_at` current through a `before update` trigger on profiles, transcriptions,
subscriptions and (later) insights and results.

## Indexes
`transcriptions (user_id, created_at desc)` serves both "all of my recordings" and "newest first", so a separate
`user_id` index would be redundant.

## Deleting an account
Every table references `auth.users (id)` with `on delete cascade`: see [account-deletion.md](account-deletion.md).
