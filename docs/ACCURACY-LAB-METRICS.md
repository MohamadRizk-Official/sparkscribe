# Speaker-detection metrics in the accuracy lab

A guide to `accuracy/lab/`, the scoring code used by `accuracy/diarize-eval.mjs`. It is separate from the app's
transcript metrics (`src/lib/metrics.js`, WER and CER). Nothing here is used by the app itself.

## Standard metrics: `metrics.mjs`

Written to match `pyannote.metrics` 4.1 (`DiarizationErrorRate`, `JaccardErrorRate`) but computed exactly on segment
boundaries instead of in frames. Inputs are lists of `{ start, end, label }` in seconds. `METRICS_VERSION` is
`lab-metrics-1` and is stored with results so a number can be traced to the code that made it.

- **Normalising**: `normalize(segs)` drops empty segments and merges one label's overlapping or touching segments, so
  a speaker can never be counted twice at the same instant.
- **Evaluated region** (`evaluatedRegion`): the extent of reference and hypothesis together. A `collar` removes a window
  around every reference segment start and end (the value is the total width); `skipOverlap` removes places where two
  reference segments intersect; a fixed `uem` can be given.
- **Speaker mapping** (`optimalMapping`, `hungarianMax`): one-to-one, chosen by the Hungarian algorithm to maximise the
  time the two labels share inside the region. Only pairs that actually co-occur are kept, so an unmapped hypothesis
  label can never be correct.
- **DER** (`der`): for each elementary interval of length d, with `n_ref` reference labels, `n_hyp` hypothesis labels and
  `n_ok` matched: total += d·n_ref; miss += d·max(0, n_ref − n_hyp); false alarm += d·max(0, n_hyp − n_ref);
  confusion += d·(min(n_ref, n_hyp) − n_ok). DER = (miss + false alarm + confusion) / total.
- **JER** (`jer`): for each reference speaker, (false alarm + miss) / the union of that speaker and its mapped label
  (1.0 when unmapped), averaged over reference speakers. Unmapped hypothesis speakers add no term, as in pyannote.
- **`standardMetrics(ref, hyp)`** returns the standard set in one call.
- **Unnamed output**: `standardHypothesis(segments)` leaves out "Unknown" and "Overlapping speech", which name nobody. In
  DER their time therefore counts as missed speech, never as success. (`namedOverlap` changes how overlap is treated.)

## Reference formats: `reference.mjs`

- `readRttm(text)`: reads NIST RTTM lines (`SPEAKER <file> 1 <start> <duration> <NA> <NA> <speaker> <NA> <NA>`) into
  `{ start, end, label }`. Lines that do not start with `SPEAKER` are ignored.
- `readSpans(json)`: reads partial human labels, `{ version, numbering, spans: [["m:ss.s", "m:ss.s", speakerNumber]] }`,
  as used by the private truth files. `toSeconds` accepts a number or a `m:ss`, `h:mm:ss` string.

## Cross-check: `crosscheck.mjs` and `crosscheck.py`

```
node accuracy/lab/crosscheck.mjs --python <python with pyannote.metrics> [--saved file.json ...]
```

Compares `metrics.mjs` with pyannote on hand-made edge cases (collars, overlap, unmapped and extra speakers, non-greedy
mappings, empty sides), 300 seeded random annotations, and optionally real saved runs. `crosscheck.py` is the Python
half; it needs `pyannote.metrics==4.1` in a separate virtual environment. The check writes nothing to the repository and
exits 1 when any difference is larger than 1e-6 s (components) or 1e-9 (rates).

## Extra diagnostics: `extras.mjs`

`labExtras(segments, ref, hyp)` adds diagnostics on exact times, using the standard mapping above (Hungarian, no collar,
overlap scored). Every threshold is exported as `EXTRAS_DEF` and written into the result, so a number is never read
without its definition.

| setting | value | meaning |
|---|---|---|
| `changeTolerancesS` | 0.5, 1.0 | how close a detected speaker change must be to a real one |
| `shortBucketsS` | 0-0.5, 0.5-1, 1-2, 2-3 s | length buckets for short turns |
| `refTurnJoinGapS` | 0.3 | reference segments of one person closer than this form one turn |
| `shortMajority` | 0.5 | a short turn's outcome is the category covering at least half of it, otherwise "mixed" |
| `splitShare` | 0.15 | a person is "split" when a second label carries at least 15 % of their single-speaker time |
| `mergeShare` | 0.15 | a label "merges" people when at least 15 % of its single-speaker time belongs to a second person |
| `minPersonS` | 5 | people and labels with less single-speaker time are not judged for splits or merges |
| `driftWindowS` | 600 | identity drift compares the wrong-person rate in the first and last 10 minutes |

It also reports where "Unknown" and "overlapping speech" landed (non-speech, single speaker, overlap) and, for
single-speaker reference time, the share given to the correct person, to a wrong person, or to no named label.

`scoreSpans(segments, spans)` scores partial human labels: each span takes the named label that covers most of it,
mapped one-to-one to the span numbers by the same Hungarian rule. A span is `right`, `wrong` or `unsure` (Unknown,
overlap or nothing named covers it). It returns the counts, the mapping and a per-span detail list.

## The older internal diagnostics: `diagnostics.mjs`

Code moved unchanged out of `diarize-eval.mjs` so saved runs can be rescored without the speech models; rescoring
reproduces the numbers stored by earlier runs. These are **not** standard benchmark metrics: they use 10 ms frames
(`FR`), "derPct" there covers single-speaker reference speech only, Unknown is counted separately, and at most 9 labels
are mapped, by brute force. Report both families, never mix them. Exports: `frames`, `hypRunsOf`, `summary`
(detected speakers, time per speaker, Unknown seconds) and `internalDiagnostics`.
