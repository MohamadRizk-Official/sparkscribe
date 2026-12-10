# Internal diagnostics: what each number means

`internalDiagnostics(segments, ref, dur, UNKNOWN)` in `accuracy/lab/diagnostics.mjs` is SparkScribe's own scoring of a
speaker result. It works on 10 ms frames (`FR = 0.01`) and was moved out of `accuracy/diarize-eval.mjs` unchanged so
saved runs can be rescored without the speech models. It is **not** a benchmark metric: `derPct` here is over
single-speaker reference speech only, it counts Unknown separately, and it maps at most nine labels by brute force. The
standard numbers live in `accuracy/lab/metrics.mjs` (see [accuracy-lab-metrics.md](accuracy-lab-metrics.md)). Report both,
never mix them. Covered by `tests/lab-internal-diagnostics-test.mjs`.

Inputs: `segments` are SparkScribe output (`{ start, end, speaker, overlap? }`), `ref` is the human reference
(`{ start, end, speaker }`), `dur` is the length in seconds. A segment marked `overlap` adds the frame label `OVERLAP`
instead of its speaker.

## The mapping
Every hypothesis label is mapped to at most one reference person, one-to-one, so that the total overlapping time is the
largest possible (`mapping`). Labels that map to nobody are allowed. Unknown is never mapped.

## Error accounting (single-speaker reference frames only)
Frames where the reference has two or more people are counted as `overlapS` and left out of the error rates. Every other
frame with one reference person is one of:

| outcome | counted when | field |
|---|---|---|
| missed | the hypothesis has no label there | `missedPct` |
| unknown | the hypothesis has only Unknown there | `unknownPct` |
| confusion | a named label is there, but none maps to the reference person | `confusionPct` |
| correct | a label that maps to the reference person is there | (the rest) |

Frames where the reference has nobody but the hypothesis names someone are `falseAlarmPct`. All four percentages are of
`singleSpeakerSpeechS`. `derPct` is missed + unknown + confusion + false alarm.

## Identity per turn
Reference segments of at least 1.5 s are "turns". A turn is scored only when it has at least one second of
single-speaker frames; its label is the named label carrying at least half of those frames (otherwise none).

- `turnsScored`: turns that were scored.
- `wrongIdentityTurns` / `wrongIdentityPct`: turns carried by a label that maps to someone else.
- `identitySwaps` and `swapExamples` (the first twelve): for one person, consecutive turns carried by different labels.
- `perPerson[name]`: turns, `labelChanges`, and the main label in the first and the second half of the recording.

## Speaker changes
`speakerChanges` compares the changes of speaker in the reference with those in the hypothesis (Unknown runs ignored)
within one second: `reference`, `detected`, `missed` (a reference change with no detected change nearby) and `false` (a
detected change with no reference change nearby).

## Short replies
A reference turn of at most 2 s with someone else speaking within a second of it is a short reply (a backchannel or an
interruption). `shortReplies.total` counts them; `standaloneReplies` and `saidOverReplies` split them by whether another
person talks over the whole reply. Each reply gets one outcome, tested in this order:

1. `own`: at least 40 % of its frames carry the right person's label
2. `overlap`: at least 40 % are marked as overlapping speech
3. `missed`: at least 60 % have no label
4. `unknown`: at least 40 % are Unknown only
5. `absorbed`: otherwise, given to a person who is talking nearby in the reference (the reply was swallowed by them)
6. `other`: otherwise, given to someone else

## Other fields
- `falseSplits` / `falseSplitS`: hypothesis runs of at most 2 s given to a person who is not speaking there at all (judged
  over at least 20 frames that have a reference, and under 20 % of them the right person).
- `overlap`: `refS` (reference overlap), `markedS` (time the output marks as overlap), and `precision` / `recall` of the
  marking, `null` when there is nothing to divide by.
- `falseExtraSpeakers`: labels with at least five seconds of speech that map to nobody.
- `falseMerges`: labels that carry at least a quarter of the speech of two or more reference people.
- `referenceSpeakers` and `speakerCountCorrect` (named labels equal reference people).
