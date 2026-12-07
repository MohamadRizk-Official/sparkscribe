# Worker: building speaker turns (`src/worker.js`)

Step 4 of the pipeline: turning the speaker model's speech regions (or, with speaker labels off, an energy detector's
runs) into the clips Whisper transcribes. The functions are `buildTurns` and `splitLong`; they are internal to the
worker and have no test of their own (the energy helpers they call are covered by `tests/diarize-energy-test.mjs`).

## Constants
| name | value | meaning |
|---|---|---|
| `MIN_TURN_S` | 0.3 | blips shorter than this are dropped |
| `MERGE_GAP_S` | 1.5 | same-speaker pieces closer than this are joined |
| `MAX_TURN_S` | 27.5 | Whisper's window is 30 s; this leaves room for padding or overlap on both sides |
| `MIN_SPLIT_S` | 16 | when a turn must be split, look for the cut between 16 s and 27.5 s into it |
| `PAD_S` | 0.2 | context added around each clip |
| `OVERLAP_S` | 1.0 | audio both pieces share when a split cannot land on a pause |

## `buildTurns(audio, segments)`
1. Compute frame energy (`frameEnergy`, 10 frames per second) and the loud runs (`energyRuns`).
2. `silenceRms` is the 10th-percentile frame energy doubled, never below 0.003: what counts as "quiet" for this file.
3. With speaker segments: sort them by start. Every loud run that the speaker model did **not** label becomes an
   `Unknown` piece flagged `fill: true` (`subtract(run, speech)`), so loud audio is transcribed or at least judged, not
   silently dropped. Without segments, every run is `SPEAKER_00`.
4. Sort everything by start and merge neighbours when the speaker is the same, the `fill` flag is the same and the gap
   is at most 1.5 s. Recognised speech and "only loud" stretches are **never** merged: a voice clip that runs on into
   tapping or breath is where Whisper invents text.
5. Drop anything shorter than 0.3 s, then run `splitLong` on the rest.

## `splitLong(turn, rms, silenceRms, out)`
While the remaining turn is longer than 27.5 s:
- Look at every frame between 16 s and 27.5 s after the current start and pick the one with the lowest 3-frame average
  energy (about the quietest 300 ms).
- Cut there (never later than start + 27.5 s). The cut is **hard** when even that moment is louder than `silenceRms`,
  that is, clearly speech.
- The piece before a hard cut gets `hardEnd: true`; the next piece gets `hardStart: true`.

Hard flags change the audio, not the timestamps: `clipFor` adds `OVERLAP_S` instead of `PAD_S` on a hard side, so a word
on the cut is heard whole by one piece or both. The words then transcribed twice are removed afterwards by
`mergeSplitPieces`, which calls `mergeOverlap` from `src/engine/merge.js` for adjacent pieces of the same speaker (see
[chunk-merge.md](chunk-merge.md)). Every segment keeps its original start and end time.

## Clips
`clipSeconds(turn)` is the length Whisper really sees (turn plus the padding or overlap on each side), and it sets the
token budget for that clip (see [worker-whisper-decoding.md](worker-whisper-decoding.md)).
