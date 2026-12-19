# Library listing and header stats (`library_list`, `library_stats`)

Read from `supabase/migrations/20261009010000_phase4_library_fixes.sql`, which replaced the first versions from
`20261009000000_phase4_library.sql` (same signatures and grants). The browser side is
[../modules/library-data.md](../modules/library-data.md); search is [library-search.md](library-search.md).

Both functions are `language sql stable`, **`security invoker`** with an empty `search_path`. They run as the signed-in
person, so row-level security decides what exists; the query also filters on `t.user_id = (select auth.uid())`.

## `library_list(p_view, p_type, p_folder, p_since, p_sort, p_limit, p_offset)`
One page of the Library plus the total for the same filters (`count(*) over ()` is repeated on every row).

| argument | default | meaning |
|---|---|---|
| `p_view` | `'all'` | `'favorites'` keeps only favourites. Any other value (`'all'`, `'recent'`, something unknown) adds no filter; "recent" is a sort, below |
| `p_type` | `null` | a recording type, or `'general'`, which also matches recordings with no type or a type outside the five named ones |
| `p_folder` | `null` | only recordings in that folder (a course), through `folder_items` |
| `p_since` | `null` | only recordings created at or after this time |
| `p_sort` | `'newest'` | `oldest`, `longest`, `shortest`, `az` (case-insensitive title), `recent` (last opened, else created); anything else is newest first |
| `p_limit` | `24` | clamped to 1 – 100 (null counts as 24) |
| `p_offset` | `0` | negative or null counts as 0 |

Ties always fall back to newest first (`created_at desc`). Durations sort with nulls last.

The named recording types are `lecture`, `meeting`, `interview`, `podcast` and `voice_message`. In the result, any other
stored type comes back as `null`, so no misleading badge is shown (older saves used `upload`).

### Columns added to each row
- `speaker_count`: distinct named speakers, not counting `Unknown`. With line-level segments it reads their `sp`
  values; for older saves it counts the speaker names in the stored transcript text.
- `coarse`: true when the recording has **no** line-level segments (a boolean in the fixed version; the first version
  returned null for these).
- `summary`: the `short_summary` of the newest ready `overview` insight, or null.
- `preview`: the first line of text (first segment, or the first paragraph of the older text), cut to 240 characters.
- `folder_ids`: every folder the recording is in.
- `total`: how many recordings match the filters (not just this page).

## `library_stats(p_month_start)`
The small overview in the Library header, for the signed-in person's recordings only:

| column | meaning |
|---|---|
| `recordings` | how many recordings |
| `seconds` | total duration (nulls count as 0) |
| `this_month` | created at or after `p_month_start`, or the start of the current database month when not given |
| `favorites` | how many are favourites |
| `by_type` | a JSON object of counts per type; unnamed types are counted as `general`; `{}` with no recordings |
