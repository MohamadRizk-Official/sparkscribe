# Launch integrity fixes

Read from `supabase/migrations/20261015100000_launch_integrity.sql` (additive; no data is changed). Rollback:
`supabase/proposed/rollback/20261015100000_launch_integrity.down.sql`. Four separate fixes:

## 1. A retried save never duplicates a recording
The migration runs `grant insert (id) on public.transcriptions to authenticated`. The browser picks the recording's id
once (`crypto.randomUUID`) and sends it with every attempt (`src/lib/transcripts.js`). If a response is lost and the
browser retries, the second insert hits the primary key and is treated as "already saved". Usage is still counted
once because `usage.transcription_id` is unique (see [billing-usage-and-quota.md](billing-usage-and-quota.md)).
Until the grant exists the app falls back to inserting without an id, as before.

## 2. Editing text cannot add unbilled time
The length-lock trigger `transcriptions_lock_duration` now also fires on updates of `transcript_text` (before it
fired on `duration_seconds` and `segments` only). The text is measured only when there are no line segments
(`case when segments is null then transcript_text end`), for both the old and the new row. Raising a recording's
billable length by more than one second above what was billed raises `recording_length_locked`. Renaming speakers or
fixing words never comes near that limit.

## 3. `billing_status()` returns only what a customer needs
The function drops the internal switches and Preview origins (`enforceQuota` and `enforceOrigins`) from its JSON. It
still returns plan, allowance, used and remaining seconds, period, cancel and payment flags, `subscriptionStatus`,
`meteringStarted` and `enforced` (a boolean). Later migrations add `tier`, `features` and `introEligible`
(see [four-tier-plans.md](four-tier-plans.md) and [flash-intro-offer.md](flash-intro-offer.md)).

## 4. Library search shows names, not speaker codes
`public.resolve_speaker_codes(text, jsonb)` replaces each `{{S1}}`-style code in a stored result with the name stored
in that result's own speaker table, or `a speaker` when there is none. It is a pure text transform, `immutable`, and
callable by signed-in users because search runs as the signed-in user. `search_library` is redefined to use it for
Notes snippets; see [library-search.md](library-search.md).
