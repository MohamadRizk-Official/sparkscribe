# Speaker research folder (October 2026): a reader's guide

`accuracy/research/speaker-2026-10/` keeps the evidence behind one decision, as it stood on 2026-10-11: **the speaker engine in
`src/engine/diarize.js` stays as it is, and nothing from this research is in production.** (The Nemotron model was
taken up later in a narrower role; see the last section.) This page says what is in the folder, how the
pieces fit, and what you cannot run from a fresh checkout. The decisions and numbers are in the folder's own
`accuracy/research/speaker-2026-10/HANDOFF.md`; read that first. The general tools for measuring speaker detection are
described in [ACCURACY-SCRIPTS.md](ACCURACY-SCRIPTS.md) and the metrics in [ACCURACY-LAB-METRICS.md](ACCURACY-LAB-METRICS.md).

## What is in the folder

| path | what it is |
|---|---|
| `HANDOFF.md` | status, the reference engine (v1), where everything lives, the confirmed limits of v1, what was tried and rejected, what is worth revisiting, and the rules carried forward |
| `protocols/nemotron-vs-v1.md` | the frozen test plan for the Nemotron-3-Diarization model against v1, written before any result existed |
| `protocols/hybrid.md` | the offline feasibility plan for combining v1 (stable identities) with Nemotron (finds short interruptions), using only saved predictions |
| `protocols/sliding-fingerprints.md` | the plan for finding missed speaker changes with short sliding voice fingerprints inside v1's single-speaker runs |
| `engines/v1-frozen.mjs` | a frozen copy of the v1 engine, identical to the shipped file except for a two-line hook (`env.onChunks`) the test runner uses |
| `scripts/nemotron-run.mjs` | offline Node inference for the Nemotron ONNX graphs: a port of the Apache-2.0 reference's feature extractor, offline chunking and speaker cache. Output is in SparkScribe's run format, with overlapping segments where two speakers talk |
| `scripts/parity_ref.py` | checks that port against the reference code: the front-end features, and the cached frames at every step of the speaker cache |
| `scripts/compare.cjs` | builds the v1-against-Nemotron table from scored result files |
| `scripts/coffee-eval.cjs` | scores a system's output on the owner's own 23-minute recording against their hand labels (round-1 spans, round-2 review answers, hand-marked switch zones) |
| `scripts/hybrid.mjs` | the hybrid analysis on saved predictions only: `dev` (analyses and the strategy grid on development data, freezing the choice), `heldout` (applies the frozen choice once), `coffee` (writes the frozen hybrid's output for scoring) |

## How the pieces fit

1. A **protocol** is written and frozen first. The rule carried forward in the handoff is "protocols are frozen before
   results; held-out data is used once; no tuning on the owner's manual answers".
2. A **run script** produces a result file per recording and system (`nemotron-run.mjs` for the new model; the frozen v1
   engine through `accuracy/diarize-eval.mjs` for the baseline).
3. The shared **scorer** in `accuracy/lab/` (standard DER and JER, with pyannote.metrics semantics) turns each run into a
   scored file. `compare.cjs`, `coffee-eval.cjs` and `hybrid.mjs` only read scored files, so they can be re-run without
   any model or audio.

## What you cannot run from a fresh checkout

- **The scripts have absolute paths from the author's machine** (the repository and a temporary scratchpad folder on a
  Windows laptop) at the top of `hybrid.mjs`, and `compare.cjs` takes its scratch folder as an argument. They are kept
  as a record of what was run, not as tools. To re-run one, change those constants to your own locations first.
- **The data is not in git.** Run outputs, scored results, engine variants and the Nemotron weights (105 MB) are in
  `accuracy/testset/research-2026-10-11/` (231 MB); AMI audio and RTTM files are in `accuracy/testset/ami/`; synthetic
  scenarios in `accuracy/testset/diar-scenarios/`; the owner's verified labels in `accuracy/testset/private/`. All of
  `accuracy/testset/` is git-ignored and must stay excluded by `.vercelignore` (a repository test,
  `tests/ignore-files-test.mjs`, checks the ignore files).
- **`parity_ref.py` needs torch** and the raw 16 kHz audio plus the JS run's dump files. The project has only three
  Python files (this one, `accuracy/lab/crosscheck.py` and `scripts/nemotron-fp16.py`); none is part of the app or of
  `npm test`.

## How this relates to the code that ships

The handoff is dated before the Nemotron model reached the app. It later did, in a narrower role than the research
tested: the worker runs it as a **second speaker model** next to the first and merges the two with `src/engine/combine.js`
([modules/combine-speakers.md](modules/combine-speakers.md)); if it cannot load or run, the first model's result is used
unchanged. See [modules/nemotron-diarization.md](modules/nemotron-diarization.md) for the code (`src/engine/nemotron.js`,
`src/engine/nemotron-files.js`, `src/engine/speaker-check.js`). The research explains why it is not trusted on its own:
alone it failed the frozen protocol (more false speaker changes, a large share of speech left unnamed), and the 43-rule
hybrid was rejected on development data, so what ships is a constrained merge, not either of those.
