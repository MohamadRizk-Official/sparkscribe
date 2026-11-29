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
