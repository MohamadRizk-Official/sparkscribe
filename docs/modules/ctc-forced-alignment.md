# CTC forced alignment (`src/lib/ctc-align.js`)

Gives each word of a text a start and end time by lining the text up with what a letter-level speech model heard.
The model (wav2vec2-base-960h, see [word-timing.md](word-timing.md)) scores every 20 ms frame of audio for each
letter; this module finds the single best path through those scores that spells exactly the words it is given. It can
only place the words it is handed, so unlike a second transcription it cannot drift onto other words. Covered by
`tests/ctc-align-test.mjs`, `tests/ctc-letters-test.mjs` and `tests/ctc-hand-built-alignment-test.mjs`.

## `lettersOf(word, vocab)`
The characters of `word`, upper-cased, that the model's vocabulary knows. `|` (the word separator) is never a letter.
A word made only of unknown characters (digits, symbols) gives an empty list.

## `forcedAlign(logProbs, frames, vocab, words, options)`
- `logProbs`: a `Float32Array` of `frames x V` log-probabilities, `V` being the vocabulary size.
- `vocab`: token to id. `'<pad>'` is the CTC blank, `'|'` the word separator.
- Returns one entry per word: `{ w, s, e }` in seconds from the start of the clip, or `null` for a word with no known
  letters (it is left for its neighbours to time), and all `null` when there are fewer frames than letters.

How it works: the target is the letters of all words joined by `|`. A trellis over (frame, token) lets each frame
either stay on the current token (or a blank) or advance to the next token; the best path is kept with back-pointers.
Walking back from the end gives the frame where each token was first entered and last held. A word starts at its first
letter's first frame and ends after its last letter's last frame (`FRAME_S` = 0.02 s per frame).

Options (`lead`, `gaps`, `wildcardLogP`): by default, audio before the first word and between words is explained as
silence (blank). With `'wildcard'`, those stretches may hold any sound at a fixed cost per frame, so speech the text
leaves out ("um", a dropped word, another person's last words) is absorbed there instead of pulling the next word back
over it. `ALIGN_SETTINGS` is the combination the app uses (`lead` and `gaps` wildcard, cost `log(0.3)`).

## `alignParagraph(logProbs, frames, vocab, context, words, start, options)`
Aligns the previous paragraph's last words (`context`) together with the paragraph's own words, so the end of the
speech before is placed too; returns `{ words, prevEnd }` where `prevEnd` is the latest end among the context words
(or `null`). If the context ran past the paragraph's own `start` and the first own word lands more than `TAKEOVER_S`
(0.5 s) after it, the context words have taken over the paragraph's opening words. The paragraph is then aligned alone
from 0.3 s before `start`, on the same model output, and the result has `alone: true` and `prevEnd: null`.

## `refineStarts(words, score, t0, options)`
Moves each word's start to where a word most likely begins, using a per-frame onset score (`score[f]` for the frame at
`t0 + f * 0.02`, from `src/lib/onset-head.js`). CTC letters tend to fire late, so the aligned start of a drawn-out word
("Sooo") sits near its end. For each word the search runs from `back` seconds before its start (never earlier than the
previous word's end minus `slack`) to `ahead` seconds after it. With `pick: 'last'` (the app's setting,
`ONSET_SETTINGS`) the latest local peak above `min` wins; with `'max'` the highest score does. The start never moves
past the word's end, word ends are never changed, `null` words stay `null`, and the input list is not modified.
