# Joining overlapping chunks (`src/engine/merge.js`)

Long recordings are transcribed in chunks where chunk B starts about one second before chunk A ends, so a few words
are transcribed twice. `mergeOverlap(aText, bText, maxWords = 12)` finds the repeated words and removes them from B.
Covered by `tests/merge-overlap-test.mjs`.

## Result
`{ a, b, removed }`: both texts trimmed and split into words, `b` without the repeated start, `removed` the number of
words dropped (0 when nothing was found).

## How a match is decided
Words are compared after lower-casing, Unicode normalisation (NFKC) and stripping everything except letters, digits
and apostrophes. The search goes from the longest candidate (up to `maxWords` or the shorter text) down to 1 word:

| overlap | accepted when |
|---|---|
| exact | 2 or more words, or a single word of 4 or more letters |
| near-exact | 4 or more words with at most one mismatched word |

Short single-word matches (`on`, `so`) are ignored, because they are usually coincidence rather than overlap.

## Cut-off word
If A ends in a fragment of 3 or more letters (`the budg`) and B starts with a word that begins with it (`budget is`),
the fragment is dropped from A and B is kept whole (`removed` is 1).

## Empty input
If either side has no words, both are returned trimmed and `removed` is 0.

## Worked examples
Checked by `tests/merge-normalisation-test.mjs`.

| A ends with | B starts with | `removed` | B after the merge |
|---|---|---|---|
| `…we met on Monday morning` | `Monday, morning we agreed` | 2 | `we agreed` (case and punctuation are ignored) |
| `…see you tomorrow` | `you tomorrow at noon` | 2 | `at noon` |
| `…we need the budget` | `budget numbers are in` | 1 | `numbers are in` (one word of 4+ letters counts) |
| `…go to a` | `a store` | 0 | unchanged (a one-letter word is coincidence) |
| `…café au lait` | `CAFÉ au lait bien` | 3 | `bien` (accents compare equal, case does not matter) |
| `…the budg` | `budget is due` | 1 | `budget is due` (A loses `budg`; B is kept whole) |
| `…it was fine` | `a different start` | 0 | unchanged |

`maxWords` limits how far back the search goes: with `maxWords = 2`, an overlap of four words is not found as one run,
but a two-word overlap at the very seam still is. Leading and trailing whitespace on either text is ignored, and an empty
A or B is returned as it is with `removed: 0`.
