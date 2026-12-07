# Recording page: speaker edits (`src/pages/transcript.js`)

Clicking a speaker's name on the recording page opens a menu to rename that person everywhere or to say who really said a
paragraph. Edits change **labels only**; the transcript words are never touched. The name-mapping helpers are in
`src/lib/speaker-names.js` ([speaker-names.md](speaker-names.md), tested by `tests/speaker-names-test.mjs`); the
page code itself has no test. Not available on `coarse` recordings (saved before line-level timestamps), where names are
shown as plain text.

## The menu (`openSpeakerMenu`)
Opened from the name button of a block (a run of consecutive lines by one speaker; `groupOf(firstId)` collects the
whole run). Items, in order:
1. **Edit name…** (not for Unknown), then a divider.
2. "This part was said by" followed by every other known speaker (not Unknown), each with its colour.
3. **Someone new…** (asks "Who said this?", gets the next unused colour).
4. **Unknown** (not offered when the block is already Unknown).

It is a `role="menu"` of `menuitem` buttons, positioned under the name and flipped above it if there is no room (12 px
margins), focuses its first item, and closes on Esc or a pointer-down outside it. Names are limited to 60 characters
(`askName` trims and slices).

## Two kinds of change
| action | function | what changes |
|---|---|---|
| Edit name | `rename(from, to)` | every segment of `from` becomes `to`; the first time, the old label is kept in `orig`. Naming someone after an existing speaker **merges** the two, and they share one colour |
| Say who said this block | `move(group, to)` | only that block's segments change; `orig` is set by `origFor(to)` |

`origFor(to)` decides the "original" label a moved block carries so Ask attributes it to the person it was moved to:
Unknown stays Unknown; otherwise the most common `orig` among segments already labelled `to`; for someone new, a fresh
"Speaker N" one higher than any number used so far.

## Saving (`afterSpeakerChange`)
1. Re-render the transcript and header, keeping the scroll position.
2. Mark the state `unsaved` and queue a save on a promise chain (`saveChain`). Saves run **one at a time and always with
   the latest state**: two quick edits whose requests finished out of order once left the older one in the database.
3. A save rebuilds the saved text (`savedText`): the first block (title and length line) is kept, with its "Speakers:"
   value replaced by the new names (or their count if it was a number), then consecutive lines of one speaker are joined
   into `[m:ss] Speaker:` paragraphs. It also stores the segments (`segmentsToStored`) through `updateTranscriptText`.
4. On success: a toast "Renamed to … · saved" (only if nothing newer is waiting) and `ui.transcriptChanged()`, so
   summaries and other results made before the change show "out of date" (the database bumps the recording's version).
5. On failure: the change stays on the page, it is still `unsaved`, a toast says it will be saved with the next change,
   and it is retried then.
6. While `unsaved` or `saving`, a `beforeunload` handler asks the browser to warn before leaving.

A plain rename also updates names inside existing results straight away through `nameMapFromSegments`.
