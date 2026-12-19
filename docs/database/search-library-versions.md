# How `search_library` got to its current shape

`public.search_library(p_query, p_limit, p_offset)` has been defined five times. Each migration replaced the previous
definition with the same arguments and the same grants (signed-in users only). What the function does today is in
[library-search.md](library-search.md); this page is the order in which it got there, so a reader of an old migration
knows which behaviour was later changed. Every version is `security invoker` with an empty `search_path`, so row-level
security and `auth.uid()` always decide whose recordings are searched (`tests/migrations-function-lineage-test.mjs`
checks that none of them was ever made a definer).

| order | migration | what changed |
|---|---|---|
| 1 | `20261009000000_phase4_library` | the first version: transcript text, titles and generated Notes searched; title matches ranked above transcript matches |
| 2 | `20261009010000_phase4_library_fixes` | `coarse` returns `false`/`true` instead of null for recordings without line-level segments; recording types outside the five named ones count as General and come back as null |
| 3 | `20261009020000_phase4_search_refinements` | a recording that contains every searched word, but never on one line, now shows lines with any of the words and says so in a new last output column, `partial` (the function was dropped and created again because it gained a column); generic "Speaker N" labels are left out of the Notes index, as they already were for transcripts |
| 4 | `20261010000000_phase4_current_notes_only` | Notes made from an older version of the transcript (`source_version` below `content_version`) no longer make a recording match or appear as a Notes hit; they stay stored and keep their "out of date" banner |
| 5 | `20261015100000_launch_integrity` | Notes snippets show speaker names, not speaker codes like `{{S1}}` |

## What stayed the same throughout
- Arguments: `p_query text`, `p_limit integer default 10`, `p_offset integer default 0`.
- The query is trimmed and cut to 200 characters; under 2 characters it matches nothing.
- The page size is between 1 and 50.
- At most 3 transcript lines and 2 Notes lines come back for each recording.
- Execute is revoked from `public` and `anon` and granted to `authenticated`.

## Why this matters when changing it again
Changing the output columns means dropping and creating the function (as version 3 did), which removes its grants; the
`revoke` and `grant` lines must be written again, and `tests/migrations-search-refinements-test.mjs` shows what to check.
A change that keeps the columns can use `create or replace`, which keeps the grants. Old Notes never need to be
re-indexed for a change to the function body, only for a change to what the Notes index contains (version 3).
