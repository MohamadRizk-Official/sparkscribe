# Tests that generate their own input

Most tests here check one hand-written example per line. A few instead build **many** inputs and check a rule that must
hold for all of them. They are plain Node scripts like the rest of `npm test`, and they are deterministic: the "random"
numbers come from a tiny seeded generator, so the same inputs run every time and a failure can be reproduced.

| test | rule checked over the generated inputs |
|---|---|
| `tests/merge-overlap-roundtrip-test.mjs` | cut a word list into two chunks that share 2 to 7 words; `mergeOverlap` gives the original text back and reports exactly the overlap size |
| `tests/align-words-properties-test.mjs` | `alignWords` maps identical lists to themselves; matches only go forward and always join words that read the same; every word that was heard is found; a word that was not heard is never matched |
| `tests/continuation-invariants-test.mjs` | `continuationMarks` returns one mark per line; each cut is paired with a continuation; cuts only happen between different speakers with no pause; the input is not modified |
| `tests/combine-properties-test.mjs` | `combineSpeakers` never overlaps, stays inside the recording, names people `SPEAKER_00…` in order of first appearance, never has more people than `maxSpeakers`, leaves its inputs alone and repeats itself |
| `tests/focus-review-sequences-test.mjs` | over 400 random quiz runs, "Got it" presses and flags, the Focused Review state stays within its size limits, survives a save and reload unchanged and never counts a flagged question |
| `tests/split-sentences-properties-test.mjs` | `splitSentences` puts the text back together, offsets only go up, and `sentenceStarts` gives one in-order start per sentence |
| `tests/subtitles-generated-test.mjs` | SRT and WebVTT files read back with numbered cues, start before end, one text line each, no arrows, escaped markup and no overlap |
| `tests/metrics-align-properties-test.mjs` | the word alignment's edit count equals an independently written edit distance, its operations replay both texts and swapping the texts swaps deletions and insertions |
| `tests/clean-and-loops-properties-test.mjs` | the cleaner adds no word and keeps every number; the loop cutter only cuts the end of a line and leaves nothing to cut again |
| `tests/srs-sequences-test.mjs` | over 3000 random ratings, steps stay inside the table, "again" is due today, due day is today plus the interval and a 100-card set fits the saved-size limit |
| `tests/segments-clock-citations-properties-test.mjs` | `fmtClock` and `parseClock` agree for every second up to 99 hours; `citedIds` and `splitCitations` agree with each other on random answers |
| `tests/studymap-apply-checks-properties-test.mjs` | whatever a checker replies, every item is kept or counted as dropped exactly once and a multiple-choice item keeps its answer among its options |
| `tests/grounding-answer-properties-test.mjs` | a citation of a line the model was not given never survives `groundAnswer`; flags agree with the citations and a second run changes nothing |
| `tests/tool-settings-exhaustive-test.mjs` | every combination of Create-tool choices has its own key; hostile input falls back to the defaults (this one enumerates instead of generating) |

## The pattern
```js
let seed = 12345;
const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
```
- Never use `Math.random()`: a failure must come back on the next run.
- Build inputs whose words are **unique** (for example a counter in each word). Otherwise a rule such as "the merged text
  equals the original" can be broken by an honest coincidence, and the test would fail for the wrong reason.
- Count how many generated inputs satisfied each rule and assert the count equals the number of inputs, so the message
  says how many were checked. Add one check that the interesting case really occurred (for example `anyMarked > 0`), so a
  generator that stopped producing cuts cannot make the test pass by checking nothing.
- Keep the loop small (a few hundred inputs): each of these runs in well under a second. A few of the newer ones run a few thousand cheap iterations; keep any one under about a second.
- Write the rule down as an **independent** computation where you can: the alignment test compares the library's edit count with a second, simpler edit distance written in the test, and the subtitle test reads the file back with its own parser instead of repeating the code's formatting.
- When a generated rule fails because of real behaviour (not a test mistake), take that input class out of the generator, write it up in [../FOUND-ISSUES.md](../FOUND-ISSUES.md) and name the issue number in a comment at the top of the test, as `tests/clean-and-loops-properties-test.mjs` and `tests/split-sentences-properties-test.mjs` do.

## When one fails
Print the generated input for the first failing case before asserting (the loop index is enough to find it again), copy it
into a normal one-example test, and decide whether the code or the rule is wrong. A real bug is written up in
[../FOUND-ISSUES.md](../FOUND-ISSUES.md) instead of being fixed inside a test.
