# Across: choosing passages and reopening saved results (`server/ai/across.js`)

How an "Across recordings" question picks what the model reads, and how a saved answer or guide is shown again
later. Other parts of Across (the page, citations in the browser) are in [across-page.md](across-page.md),
[across-ask.md](across-ask.md), [across-guide.md](across-guide.md) and [across-refs.md](across-refs.md).
Covered by `tests/across-select-retrieval-test.mjs`, `tests/across-resolve-excerpts-test.mjs` and `tests/across-test.mjs`.

## Limits
| constant | value | meaning |
|---|---|---|
| `MIN_RECORDINGS` | 2 | fewest recordings in a selection |
| `ASK_MAX_RECORDINGS` | 12 | most recordings for one question |
| `GUIDE_MAX_RECORDINGS` | 10 | most recordings for a combined study guide |
| `EXCERPT_BUDGET` | 9000 | tokens of transcript passages sent per question (about 35 minutes of speech) |

## `selectAcross(recs, { question, keywords, budget, priority })`
Returns `{ mode, ids }`, where `ids` is a `Map` from each recording's label (`R1`, `R2`, …) to the line ids to send.

1. **Small collections are sent whole** (`mode: 'full'`): if every line of every recording fits in `budget`, nothing is
   ranked and nothing can be missed.
2. Otherwise (`mode: 'retrieval'`) every recording is cut into chunks (`buildChunks`, the same as single-recording Ask) and
   all chunks are scored together with BM25 (`bm25`, see [retrieve.md](retrieve.md)). Question words weigh 1, expanded
   keywords 0.6. A chunk containing a line behind a recording's key points (`priority`) gets a boost of half the top score.
3. Chunks are taken in this order until the budget is used: the best chunk of **every recording that matches at all**; then the
   ten best overall; then the neighbours of what was taken (same recording only); then any further matches.
4. No recording may take more than a fair share when others also match: the cap is the larger of `budget / matching × 2`
   and 30% of the budget.
5. Lines come back in time order for each recording. A recording with no matching passage still has an entry, with an
   empty list. A question that matches nothing selects no lines at all.

## `resolveItem(row, live)`
A saved result keeps the text the model wrote with tokens for recording titles and speaker names, plus a `sources` list
(label, recording id, version, speaker basis, the title and speakers as they were). `resolveItem` turns it into what the
page shows now. `live` is a `Map` of the recordings that still exist (`{ title, version, segments, basis }`).

For each source:
- **`deleted`**: the recording is not in `live`. Its saved title and speaker names are used and its links are marked
  `available: false`.
- **`current`**: the recording's version is the same as when the result was made, or its speaker basis
  (`{ n, text, parts }`, see `sameBasis` in `src/lib/speaker-refs.js`) is the same. The current title and speaker names are shown.
- **`edited`**: the version changed and so did the basis (the words or who said what changed), so the result may be out of date.
  Current titles and names are shown and the page can warn.

Titles in `refs` and in each source list of `themes`, `definitions`, `distinctions` and `self_check` are refreshed in the same way.
The returned object has `id`, `kind`, `question`, `createdAt`, the resolved `content` and a `recordings` list with each
source's `status`. A row with no sources or no content resolves to an empty `content` and an empty `recordings` list.
