# AI evaluation scripts (`qa/ai-eval/`, `qa/ai-real/`)

`npm test` never calls a real AI model: the study, Ask and Summary code runs against a scripted provider
([scripted-ai.md](scripted-ai.md)). Whether the real model's flashcards and quizzes are *good* is a different
question, answered by three small scripts that are run by hand, cost a few cents, and need a key. Their results go to
`qa/out/`, which is git-ignored. No script reads production data: every recording is synthetic, or a private
transcript the person running it points at from outside the repository.

## Setup common to all of them

- The key is read from `ANTHROPIC_API_KEY` in the environment or from `.env.local`, into that process only; it is
  never printed or written. Without it `qa/ai-eval/run.mjs` stops with exit code 2.
- The database is `tests/memory-store.mjs` (in memory), so there is no Supabase and no account.
- `AI_PROVIDER` is cleared so the real provider is used; the usage lines the server prints (`[ai-usage] {...}`) are
  collected to report tokens, latency and cost per run.

## `qa/ai-eval/run.mjs`: old engine against new engine

Runs the same recordings through the earlier study engine (the app's `server` and `src/lib` folders exactly as they
were at a git commit, unpacked with `git archive` into `qa/out/ai-eval/_engine-<commit>`) and the current engine, then
scores each result with `qa/ai-eval/metrics.mjs`.

```
node qa/ai-eval/run.mjs [--engines old,new] [--tools flashcards,quiz] [--cases id,...]
                        [--private path/to/segments.json] [--reference path/to/reference.json]
                        [--repeat N] [--out dir] [--old-commit 96a1ebc]
```

- `--cases` picks from the fixed recordings in `qa/ai-eval/fixtures.mjs`: an economics lecture, a database lesson,
  a four-person meeting, an interview, a short voice note, and the economics lecture again with typical recognition
  errors. Each plants what a good result must do (see below).
- `--private` adds one real transcript (a JSON array of `{ s, e, sp, t }` segments) as the case `private-lecture`.
  Write `--out` outside the repository too, so the results stay private.
- `--reference` is an independently written list of the recording's important concepts
  (`{ concepts: [{ id, tier, name, groups }] }`), used only for the private case.
- `--repeat N` runs each case N times, to see whether the engine finds the same concepts every time.

Each run writes `<case>.<engine>.<kind>[.rN].json` (`{ row, content }`) and a `summary.json`. Because the real model
is not deterministic, compare averages over a few runs, not single results.

## `qa/ai-eval/remeasure.mjs`: re-score without calling the model

`node qa/ai-eval/remeasure.mjs [dir]` recomputes the measures for every saved result with the current
`metrics.mjs` and rewrites `summary.json`. Use it after changing a measure. The file name decides the case, engine and
kind, so only files named like `<case>.<old|new>.<flashcards|quiz>.json` are read.

## What is measured

All measures are plain functions in `qa/ai-eval/metrics.mjs` (covered by `tests/ai-eval-metrics-test.mjs` and
`tests/ai-eval-fixtures-test.mjs`).

| measure | meaning |
|---|---|
| `circular`, `vague` | items the study engine's own filters (`isCircular`, `vagueStart` in `server/ai/study.js`) would reject. For the current engine this is zero by construction. |
| `duplicates` | an item whose question shares at least 60 % of its content words with an earlier one |
| `speakerRefs`, `sentenceRecall` | questions about *who* said something, or "what did X say", instead of about the idea |
| `trueFalse`, `trueFalseRestating` | true/false items, and how many restate a line of the recording |
| `giveaway` | a multiple-choice answer at least 1.8 times longer than every other option, and 25 or more characters longer |
| `withExplanation`, `withRefs` | items with an explanation, and with source references |
| `answerWords`, `questionWords` | average length in words |
| `trapHits` | items about logistics, personal remarks or filler (the planted *traps*): should be zero |
| `coverage`, `missed` | planted *concepts* tested, as `n/total`, and which were not. A concept counts when any one of its keyword groups has every word, at the start of a word |
| `attributionChecked`, `attributionLost` | items about a school's or person's position, and how many do not name the holder |
| `skills` | quiz only: how many items per skill |
| `refCovered`, `tier1Covered`, `refMissed` | coverage of the independent reference list (`referenceCoverage`), never the engine's own concept list |

## `qa/ai-real/run.mjs` and `qa/ai-real/across.mjs`: budgeted grounding checks

- `run.mjs` makes at most seven real calls on a scripted bake-sale meeting with known facts (a task done, an idea
  dropped, a price agreed, a question the transcript cannot answer). It generates the action plan, the meeting recap,
  the insights, the overview and three Ask questions, to check they only say what the transcript supports. Pass
  names (`recap`, `insights`, ...) to run only some checks. Results go to `qa/out/ai-real-results*.json`.
- `across.mjs` does the same for Ask across recordings on the synthetic lectures and meetings in
  `qa/fixtures/across.mjs`. They have known ground truth: a claim made in one lecture and corrected in another, a
  topic that appears in three lectures and one that appears in none, a title close to another's but with different
  content. It writes answers, citations, tokens, cost and latency to a JSON file in `qa/out`.

Both read only the keys `ANTHROPIC_API_KEY` and `AI_MODEL*` from `.env.local`, and report the cost of the run from
the usage lines (no transcript text is in them). Run them only when the prompts or the grounding code change: they spend real money, and the unit tests
already cover the grounding rules ([scripted-ai.md](scripted-ai.md)).
