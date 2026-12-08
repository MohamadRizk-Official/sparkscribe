# Saved Thunder history (`across_items` and `across_save`)

Read from `supabase/migrations/20261016100000_four_tier.sql`. The feature itself is described in
[../api/across.md](../api/across.md) and [../modules/across-guide.md](../modules/across-guide.md).

## What a row is
One saved answer (`kind = 'ask'`) or combined study guide (`kind = 'guide'`) made from a selection of recordings.

| column | rules |
|---|---|
| `recording_ids` | 2 to 12 recording ids, sorted and de-duplicated |
| `set_key` | the sorted ids joined with commas (at most 600 characters): groups the history of one selection |
| `question` | required for an `ask`, absent for a `guide` (checked by `across_items_question_kind_check`); at most 600 characters |
| `content` | a JSON object of at most 65,536 bytes |
| `sources` | a JSON array of at most 16,384 bytes: a snapshot of each recording (id, label, title, version, transcript fingerprint) so deleted and edited recordings can be flagged |
| `request_id` | chosen by the browser per request; `(user_id, request_id)` is unique, so a retried save is stored once |

No audio and no transcript text is copied. Answers keep citations such as `[R2:45]` and tokens such as `{{R2.S1}}`,
which are resolved against the recordings when shown, so renamed speakers and recordings show their current names.

## Who can read and write
Row-level security is on. Signed-in users may **read and delete** their own rows (`select, delete` grants and two
policies that match `auth.uid()`); they can never insert or update. The only way in is `across_save`.

Rows are kept after a plan ends (they stay readable on every plan) and are removed with the account or by the user.

## `across_save(secret, request, kind, ids, question, content, sources)`
Server only (needs the billing secret) and always for `auth.uid()`. In order:

1. `not signed in` (`42501`) without a session; the server secret is checked next.
2. `bad request` (`22023`) without a request id.
3. `bad selection` when the distinct non-null ids number fewer than 2 or more than 12.
4. `unknown recording` unless every id is a recording owned by the caller (the function is `security definer`, so
   the check is explicit).
5. `bad sources` unless `sources` is an array of objects whose `id` is a uuid among the selected ids.
6. Takes a per-user advisory lock, then returns `{ saved: true, id, created_at, duplicate: true }` if the request id
   was already stored.
7. Refuses with `{ saved: false, reason: 'full', limit: 500 }` at 500 items per account. Nothing is deleted
   automatically; the page asks the person to remove old items.
8. Otherwise inserts and returns `{ saved: true, id, created_at }`. A `guide` never stores a question.
