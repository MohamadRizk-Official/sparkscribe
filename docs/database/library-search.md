# Library search (`public.search_library`)

How the My Library search ranks and shows results, read from the latest definition of the function in
`supabase/migrations/20261015100000_launch_integrity.sql` (earlier versions are in the phase 4 migrations listed in
[../DATABASE-MIGRATIONS.md](../DATABASE-MIGRATIONS.md)). The browser side is `src/lib/library.js` and
`src/lib/transcripts.js`.

## Inputs
`search_library(p_query, p_limit = 10, p_offset = 0)`. It is `security invoker` with an empty `search_path`, so it
runs as the signed-in user and only ever sees that user's rows (`auth.uid()`).

- The query is trimmed and cut to 200 characters. A query shorter than 2 characters (after trimming) returns nothing.
- `p_limit` is clamped to 1 – 50 and `p_offset` is never negative.

## Which recordings are candidates
A recording is a candidate when any of these hold:

1. its transcript search vector matches the query (`websearch_to_tsquery`, English);
2. its **title** contains the query text (case-insensitive; `%`, `_` and `\` in the query are escaped, so they
   match literally);
3. its generated **Notes** match, but only Notes made from the recording's current version
   (`source_version = content_version`). Out-of-date Notes stay stored and show their banner, but are not searched.

## Score
`ts_rank_cd` with weights `{0.02, 0.2, 0.4, 1.0}` for transcript matches, **plus 10** for a title match, **plus 0.1**
times the best Notes rank. Results are ordered by score, then newest first. A title match therefore always outranks
a content-only match.

## What comes back per recording
`transcription_id`, `title`, `recording_type` (one of lecture, meeting, interview, podcast, voice_message, otherwise
null), `created_at`, `duration_seconds`, `is_favorite`, `title_match`, `coarse`, `score`, `match_count`, `hits` and
`partial`.

- `coarse` is true when the recording has no line segments (an older save stored as paragraphs).
- **Transcript hits:** up to 3 lines that contain **all** the query words. `match_count` is how many lines matched.
  Older saves are read from the `[clock] Speaker:` text format and given the same shape.
- **Partial fallback:** if no single line has every word, up to 3 lines containing **any** of the words are shown
  instead and `partial` is true.
- **Notes hits:** up to 2 matching Notes items, labelled `source: 'notes'`, appended after the transcript hits and never
  mixed into them. Speaker codes are resolved to names (see [launch-integrity.md](launch-integrity.md)), and
  generic labels such as "Speaker 2" are removed so they do not match.
- Snippets use `ts_headline` with the control characters `chr(2)` and `chr(3)` as start and stop markers (up to 30
  words, at least 12), so the browser can highlight without trusting HTML from the database.
- Transcript lines match on the speaker's **name** plus the text, except for the automatic "Speaker N" labels, which
  are left out of the searched text.
