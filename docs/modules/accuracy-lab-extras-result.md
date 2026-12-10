# `labExtras`: reading the result

`labExtras(segments, ref, hyp, unknown)` in `accuracy/lab/extras.mjs` returns one object. The settings behind it are
listed in [../ACCURACY-LAB-METRICS.md](../ACCURACY-LAB-METRICS.md) and exported as `EXTRAS_DEF`; the result carries them
as `definitions`, so a number can always be read next to the thresholds that produced it. Covered by
`tests/lab-extras-basic-test.mjs` and `tests/lab-extras-short-drift-test.mjs`.

Inputs: `segments` are SparkScribe's own output (used only to find Unknown and overlap-marked stretches); `ref` is the
human reference `{ start, end, label }`; `hyp` is the standard hypothesis, named speakers only (no Unknown, no overlap).
Everything is scored with the standard mapping of `accuracy/lab/metrics.mjs`: Hungarian, no collar, overlap scored.

| field | what it holds |
|---|---|
| `definitions` | the thresholds used (`EXTRAS_DEF`) |
| `mapping` | hypothesis label → reference person |
| `speakerCount` | `reference`, `detected`, and `lostPeople`: reference people no label was mapped to |
| `singleSpeech` | for time when exactly one reference person speaks: `seconds`, `correctPersonPct`, `wrongPersonPct` (a named label that is someone else) and `noNamedLabelPct` (missed, Unknown or overlap-marked). The three percentages add up to 100 |
| `unknownS`, `overlapMarkedS` | seconds the output called Unknown, or marked as overlapping speech, split by what the reference had there: `nonSpeech`, `single`, `overlap` |
| `splits` | people whose single-speaker time is spread over more than one label (see below) |
| `merges` | labels that carry more than one person (see below) |
| `changes` | speaker changes at each tolerance (`within0.5s`, `within1s`): `reference`, `detected`, `missed`, `false` |
| `shortUtterances` | short reference turns, bucketed by length, each split into `standalone` and `saidOver` and tallied by outcome |
| `drift` | wrong-person rate in the first and the last ten minutes, or a `note` when the recording is too short |

## Splits and merges
A person is judged only if they have at least `minPersonS` (5 s) of single-speaker time, and a label likewise. A person is
**split** when a label that does not map to them carries at least `splitShare` (15 %) of their time; each entry lists the
`intoLabels` with their `share`. A label **merges** people when at least two reference people each make up `mergeShare`
(15 %) of its single-speaker time; each entry lists the `people` with their `share`.

## Speaker changes
Reference turns are built by joining segments of one person that are less than `refTurnJoinGapS` (0.3 s) apart; a
change is where the person of the next turn differs. Hypothesis changes are taken from runs of one label (gaps under
0.5 s joined). A reference change is `missed` when no detected change is within the tolerance; a detected change is
`false` when no reference change is within it.

## Short utterances
Reference turns longer than the lower and up to the upper edge of a bucket (`0-0.5s`, `0.5-1s`, `1-2s`, `2-3s`) are
counted. `saidOver` means another person's reference segment covers the whole turn; otherwise it is `standalone`. Each
turn gets the outcome that covers at least `shortMajority` (half) of it, else `mixed`: `own` (the right person),
`otherPerson`, `unknown`, `overlapMark` or `missed`. Every bucket is always present, with zeros when empty.

## Drift
Only for recordings of at least twenty minutes (twice `driftWindowS`). With one global mapping, `firstWindowWrongPct`
and `lastWindowWrongPct` are the share of single-speaker time given to a wrong named person in the first and the last ten
minutes. A label that takes over late in the recording shows as a low first value and a high last value. Shorter
recordings return `{ note: "recording shorter than 20 min" }` instead.
