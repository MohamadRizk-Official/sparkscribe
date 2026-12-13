# Speaker labels after transcription (`src/engine/speaker-words.js`)

Lines stay the clips transcribed in production (cut at the first speaker engine's turns, `worker.js buildTurns`), so
**words are never changed**. The more accurate combined speaker result only decides who said them. Test:
`tests/speaker-words-test.mjs`.

- `labelMap(first, final)`: maps each first-engine label to the final label it overlaps most in time (`Unknown` ignored).
  Used for lines the final result says nothing about.
- `runsIn(final, start, end)`: the final result's stretches inside a line, one per person in turn; stretches shorter than
  `MIN_RUN_S = 0.5` s join a neighbour.
- `planLines(lines, final, { map })`: per line `{ speaker, runs }`; two or more runs mean a speaker change inside the line.
- `splitLine(line, times, runs)`: splits a line at the change using word times (forced alignment, `lib/ctc-align.js`).
  Without word times the line keeps a single label (whoever is heard most), so text is never moved on a guess.
- Tuning constants: `MIN_WORDS = 1`; `SNAP_WORDS = 1` moves a change one word from a sentence end onto that end
  ("What is this? I" / "don't know." → "What is this?" / "I don't know.").

Reference: `accuracy/research/speaker-2026-10-30/PROTOCOL.md`, addendum 8. `docs/modules/continuation.md` covers how a
remaining mid-sentence cut is displayed.

## How `splitLine` decides where the pieces fall
Read from `splitLine` in `src/engine/speaker-words.js`; pinned by `tests/speaker-words-test.mjs` and
`tests/speaker-words-split-merge-test.mjs`.

1. **Who said each word.** A word's time is its middle point. It belongs to the run it falls inside, or to the nearest
   run when it falls in a gap. A word with no time (numbers, symbols) takes the speaker of the word before it; a line
   that starts with untimed words takes the speaker of its first timed word.
2. **Pieces.** Consecutive words by the same person form a piece.
3. **Short pieces join a neighbour.** While any piece has fewer than `minWords` words (and there is more than one
   piece), the first such piece in line order is merged into one neighbour: the only one at either end of the line, otherwise
   the longer of the two (the one before it when they are equal). Neighbours that now belong to the same person are joined,
   so `A B A` with a one-word `B` becomes a single `A` piece. With the default `MIN_WORDS = 1` nothing is ever
   short, so this step only matters when a caller passes a higher `minWords`.
4. **Snap to a sentence end.** For each change, if a sentence end (`.`, `?` or `!`, optionally followed by a closing
   quote or bracket) lies within `snap` words (default 1) of the change, the change moves to just after it.
5. **Result.** If only one piece is left, the line is returned whole with that person's name. Otherwise each piece starts
   at its first timed word (never earlier than 10 ms after the previous piece), the first piece keeps the line's start, the
   last keeps its end, and each piece's end is the next piece's start.

`splitLine` returns `null`, leaving the line alone, when there are fewer than two runs, when `times` does not have one
entry per word, or when no word has a time. The words are never edited, reordered or dropped.
