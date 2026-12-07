# Worker: who said each word (`assignSpeakers` in `src/worker.js`)

Step 8 of the pipeline, run only when the second speaker model's combined result was accepted (`finalSpeakers`). The text
and the clips never change; only the speaker labels do, and a line may be split in two where the checked result hears a
change of speaker. The planning helpers are in `src/engine/speaker-words.js` (see
[speaker-words-overview.md](speaker-words-overview.md)).

## Steps
1. `planLines(lines, final, { map: labelMap(first, final, UNKNOWN), unknown: UNKNOWN })` gives each line one label (the
   voice the checked result hears most in it) and the list of speaker `runs` inside it.
2. Lines with more than one run are the **mixed** lines; only they need word times.
3. Each mixed line becomes a clip of its audio padded by 0.2 s (`TIMING_PAD_S`), with its words (`wordsOf`) and the clip's
   offset in the recording.

## Two ways to get word times
- **On the page** (`pageTiming`): when the page already times sentences, the worker relabels every line with its single
  label now and returns `refine` (the mixed lines and their clips). The page splits them after the transcript is shown,
  once its own timing worker has loaded the alignment model, so the model sits in memory once. `stats.timingDevice` reads
  "page (after the transcript is shown)" and `linesWordTimed` is 0.
- **In the worker**: `loadTiming` loads the sentence-click timing model (`src/engine/word-timing.js`, the same file the
  page's `align-worker.js` uses, so no extra download if it is cached), on a GPU device of its own (`ownGpuDevice`) when
  the run is on WebGPU. Each clip is timed with `timeClip`; a failure on one clip is a warning and that line keeps one
  label. The model is disposed and the GPU device destroyed afterwards.

If word timing cannot load at all, every line simply keeps one speaker (the one heard most), and the transcript is still
returned.

## Result
`splitLine(line, times, runs)` cuts a line at the word times where the speaker changes. The function returns the new
`lines` and `stats`: `linesWithChange`, `linesWordTimed`, `linesSplit`, `piecesRelabelled`, `timingDevice` and
`wordSeconds` (how long this step took). These are merged into `stats.speakers.combined`.
