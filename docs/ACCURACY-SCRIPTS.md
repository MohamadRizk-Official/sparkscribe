# Accuracy scripts

A guide to the command-line tools in `accuracy/`. They measure how well the on-device pipeline transcribes and tells
speakers apart. Written from reading the scripts' own header comments; for the metric definitions and test-set layout
see `accuracy/README.md`. Everything runs on the local machine and no audio is uploaded.

| script | what it is for |
|---|---|
| `score.mjs` | score one transcript against a reference (WER, CER, important words) |
| `make-index.mjs` | write `index.json` for a test-set folder |
| `copy-testset.mjs` | copy the test sets into a built eval bundle |
| `diarize-eval.mjs` | score speaker detection ("who spoke when") on one recording |
| `diarize-run.mjs` | run the speaker test set gently, one recording at a time, resumable |
| `diarize-build.mjs` | build labelled multi-speaker test recordings from AMI meetings |
| `diarize-diff.mjs`, `diarize-review.mjs`, `diarize-truth.mjs`, `switch-tool.mjs` | compare, review and hand-label speaker runs |
| `seek-eval.mjs` | measure where sentence-click playback would start |
| `diarize-suite.sh`, `diarize-all.sh` | shell wrappers that run the speaker evaluation over the whole set |

## Scoring one transcript: `score.mjs`

```
node accuracy/score.mjs reference.txt hypothesis.txt [--terms "Hadi Salame, SparkScribe"] [--diff]
npm run accuracy:score -- reference.txt hypothesis.txt
```

- Prints `WER` and `CER` with the substitution (S), deletion (D), insertion (I) and reference-word (N) counts.
- Uses the same functions as the in-app lab (`wer`, `cer`, `termRecall`, `pct` from `src/lib/metrics.js`).
- An exported `.txt` transcript can be passed as is: the file header (name line and the `Length: …` line) and the
  `[0:14] Speaker 1:` header lines are stripped before scoring.
- `--terms` takes a comma-separated list and prints `Important words found x/y`, listing any that are missing.
- `--diff` prints the aligned words: `[ref→hyp]` for a substitution, `[-word]` for a deletion, `[+word]` for an insertion.
- With fewer than two file arguments it prints the usage line and exits with status 1.

## Test-set helpers: `make-index.mjs` and `copy-testset.mjs`

`make-index.mjs <folder>` (default `accuracy/testset/synthetic`) lists every audio file in the folder
(`.wav .mp3 .m4a .mp4 .ogg .opus .webm .flac .aac .mov`) and writes `index.json` next to them. A test item is
`<name>.<audio>` plus `<name>.ref.txt`, and optionally `<name>.meta.json` and a turns file; the index records which of
those exist, so the eval page can load the set from the dev server. It prints `index.json: N items with references`.

`copy-testset.mjs [out-dir]` (default `dist-eval`) copies `accuracy/testset` into `<out-dir>/accuracy/testset` when the
folder exists. `npm run eval:build` runs it after building the eval bundle so `npm run eval:serve` can serve the sets.

## Speaker detection on one recording: `diarize-eval.mjs`

```
node accuracy/diarize-eval.mjs <audio> [--speakers N] [--rttm ref.rttm] [--json out.json] [--label name] [--quiet]
```

Runs the app's own speaker code (`src/engine/diarize.js`, or another file given with `--module`) in Node on the CPU,
with the same models, and scores it. Audio is decoded with the app's bundled ffmpeg (wasm).

- `--speakers N` fixes the speaker count; `0` or omitted means Auto.
- **With an RTTM reference** (for example the AMI meetings): speaker count, missed, false-alarm and confusion time
  (DER-style), Unknown time, false and missed speaker changes, and identity swaps (a person's turns carried by someone
  else's label, or one person's label changing part-way).
- **Without a reference** (a private recording): a per-minute speaker timeline and a voice-consistency check that flags
  turns that sound more like another speaker than the one they were given.
- `--json` saves the full result; `--rescore <saved.json>` scores a saved run again without re-running the models.
- `--features name=0,…` switches named features of the speaker module off for an experiment.
- `--quiet` prints only the summary, which is what the shell wrappers use.
- Exits with a usage line when no audio file is given.

## Running the whole set: `diarize-run.mjs`, `diarize-suite.sh`, `diarize-all.sh`

`diarize-run.mjs <out-dir>` runs the speaker test set **gently**: one recording at a time, CPU threads capped
(`--cores`, default 8, never all CPUs; `--model-threads`, default 2), below-normal priority, a memory stop
(`--max-rss-mb` 6000, `--min-free-mb` 4000) and a per-recording timeout (`--timeout-min`, default 20). A result is saved
after every recording (`<out-dir>/<name>-v3.json`, plus a line in `progress.jsonl`), and a rerun skips results already
saved for the same speaker code, so an interrupted run resumes. It refuses to start if `src/engine/diarize.js` has
uncommitted changes, so a result always belongs to a known version of the code.

- Job names are `<recording>-auto` and `<recording>-n<count>`; `--list` prints them and `--only a,b` selects some.
- The recordings: the private 23-minute recording, `two-short-interruptions`, the AMI meetings (headset mix, the far
  microphone of ES2004a, and held-out IS1009c and EN2002d), and the labelled scenarios.

`diarize-suite.sh <out-dir> [tag]` and `diarize-all.sh <out-dir> <tag> [module]` are plain shell wrappers that call
`diarize-eval.mjs` for each recording, Auto and with the true speaker count, and write one JSON per run into the output
folder. `diarize-suite.sh` also prints a one-line summary per run (DER, confusion, Unknown, wrong turns, identity swaps,
false and missed changes, elapsed seconds). `diarize-all.sh` covers the larger set, including all the scenarios.

## Building labelled scenarios: `diarize-build.mjs`

```
node accuracy/diarize-build.mjs
```

Builds new conversations with a known "who spoke when" in `accuracy/testset/diar-scenarios/`, by cutting clean
single-speaker turns out of the AMI meetings (`accuracy/testset/ami`, which must be downloaded first) and
re-assembling them. It writes `<name>.wav` (16 kHz mono, 16-bit) and `<name>.rttm` for each scenario. The random choices
use a fixed seed, so a rebuild gives the same files. Input WAVs that are not 16 kHz 16-bit are rejected.

| scenario | what it checks |
|---|---|
| `one-speaker-variation` | one person; some turns pitched up or down, louder or quieter, one from further away |
| `two-short-interruptions` | two people; many 0.5-1.5 s interjections ("yeah", "right") |
| `three-long-return` | three people, about 20 minutes; one leaves for 7 minutes and comes back; long silences |
| `five-speakers` | five people from two meetings |
| `similar-voices` | two women whose voices are close, plus one man |
| `noise-and-distance` | three people with steady background noise; one moves away from the microphone halfway |

## Comparing and hand-labelling speaker runs

These scripts exist for listening reviews of one private recording. They read and write files under
`accuracy/testset/private/`, which is git-ignored, and none of them changes a truth file.

- **`diarize-diff.mjs <audio> <before.json> <after.json> [--min 1.5] [--md out.md]`**: finds each stretch (at least
  `--min` seconds) where two `diarize-eval.mjs --json` runs give different labels, transcribes it locally with Whisper
  base, and lists both labels with the words, so a person who knows the voices can check which run is right.
- **`diarize-review.mjs <v1-run.json> <candidate-run.json> [name]`**: builds a local listening page of the moments where
  two runs disagree, with the words, the two labels and buttons to say who is really talking. Speaker numbers follow the
  first run; moments already answered show that answer; the rest are marked unverified. Moments are grouped by review
  priority. `--words-from <key.json>` reuses words from an earlier build; `--referee <run.json>` adds an independent
  diarization, settling moments where it clearly sides with one run (a fixed 1-in-4 sample is kept as spot checks).
- **`diarize-truth.mjs <reference-run.json> <run.json>`**: scores a run against the listening answers in
  `coffee-truth.json`. A run's labels are first matched to the reference run's numbering by shared time.
- **`switch-tool.mjs <recording.wav> [truth.json] [key.json]`**: builds a local tool for marking when the speaker changes
  inside the "changes part-way" moments: waveform, playback at 1x, 0.75x and 0.5x, and marks for a single switch instant,
  a hand-over, or "uncertain". Each save is a new dated JSON file.

## Sentence-click playback: `seek-eval.mjs`

```
node accuracy/seek-eval.mjs <audio> <reference.words.json> <turns-run.json> [--methods current,tiny,ctc] [--max N] [--json out] [--only i,j]
```

Measures, for every sentence of the transcript lines, where playback would start when the sentence is clicked, against
human word times (AMI). A sentence is scored only when its first word is found in the reference, so its true start is
known. Each click is classified as:

| result | meaning |
|---|---|
| good | in the gap before the first word, at most 0.45 s early and at most 0.08 s late |
| previous | 0.08 s or more of the speech before is heard |
| preroll | only silence before it, but more than 0.45 s |
| late | clips the word by more than 0.08 s |

`--methods` compares ways of timing a sentence: `current` (the app's breath-based estimate for the first sentence,
word times from a small Whisper for the rest), `tiny` (those word times for every sentence), `ctc` (forced alignment of
the line's own text), `est`, and the `ctcw`, `ctcg` and `ctc0` variants of the forced alignment. `--max N` limits the
lines and `--only i,j` prints just those lines with their aligned word times. The seek rules being measured live in
`src/lib/seek.js` and `src/lib/align-words.js`.
