# Home page: progress, device chip and quality chip (`src/main.js`)

How the page turns the worker's messages ([worker-messages.md](worker-messages.md)) into the progress panel. No test
covers it (needs a DOM and a worker).

## Starting the worker lazily
The transcription worker is a sizeable download that a visitor who is only reading the page does not need yet.
`detectDeviceSoon()` therefore sends `{ type: 'detect' }` (which creates the worker) **once**, at the first of: a
`pointerdown`, `keydown`, `dragenter` or `focusin`, or the page being idle (after `load`, via `requestIdleCallback` with
a 3 s timeout, else a 1.5 s timer). Choosing a file also calls it. A worker `error` event shows the error panel with the
message. `killWorker()` terminates the worker (used when starting over).

## Message handling (`onWorkerMessage`)
`device` → device chip; `stage` → `setStage`; `status` → status line; `progress` → download rows; `run-progress` →
percentage inside the current stage; `quality` → quality chip; `language` → stored on the state; `complete` →
`onComplete`; `debug` → `window.__dbgSpeakers` or `window.__dbg` (for the accuracy lab); `error` → clears the working
background and shows the error with its stack.

## Steps and the overall percentage
Stages in order: `decode`, `analyze`, `load`, `speakers`, `run`, `review`, `done`. The `review` step ("re-checking") is
hidden until the worker enters it. Each stage owns a slice of the overall bar (`STAGE_SPAN`):

| stage | from % | to % |
|---|---|---|
| decode | 0 | 6 |
| analyze | 6 | 8 |
| load | 8 | 18 |
| speakers | 18 | 32 |
| run | 32 | 92 |
| review | 92 | 99 |
| done | 100 | 100 |

`setStagePct(p)` never moves backwards (it keeps the maximum, capped at 100) and `renderPct` computes
`a + (b − a) × stagePct / 100`, again never below the previous overall value. During `run`, `speakers` and `review`, once
the stage is over 3 % done and 4 s old, the page shows "≈ N left in this step" (elapsed × (1 − p) / p).

- `onStatus(text)` reads a `NN%` from status text: during `decode` it drives the stage percentage; during `speakers`,
  text starting "Finding" maps 0–100 to the first half and "Recognizing" to the second half.
- `onDownload(p)` keeps one progress row per model file (name, percent, size in MB) and removes it when the file is done.
  The stage percentage during `load` is total bytes loaded over total bytes. On the very first run the status line reads
  "N of M MB". The first run is also why the load step is labelled "Set up" rather than "Get ready", with a one-time note.
- The page background wave rests (`bg-working`) while any stage but `done` is active.

## Device chip (`setDevice`)
Shows "GPU accelerated" on WebGPU, otherwise "CPU mode" with a "why?" link. On a CPU the **Whisper large-v3 turbo** option
is disabled ("needs a GPU") and a selected `turbo` falls back to automatic. If the worker says `no-webgpu` but the page
itself has `navigator.gpu`, the reason becomes `worker-only` ("only half-supports the GPU"). Clicking the chip (or Enter or
Space) opens an explanation for each reason: `no-webgpu`, `worker-only`, `no-adapter`, `error`, `load-failed`, `forced`
(see [worker-model-loading.md](worker-model-loading.md) for what sets them), each with what to try, and the note that
everything still works on the CPU, just slower.

## Speed note (`updateModeNote`)
Under the mode choice, once the device is known: custom model chosen; whether Best Accuracy will double-check who said
each sentence (not with speakers off or set to 1 or more than 4, or under 4 GB of device memory, matching the worker's rule);
a lighter model on CPU; and, until the models are cached, the size of the one-time download.

## Audio quality chip (`showQuality`)
Shows the rating and the first issue. Clicking opens the measured values: speech level and background level (dBFS),
speech-to-noise (shown as "60+ dB (no audible noise)" from 60 up), and the percentage of clipped samples, plus what the
cleaned working copy had done to it (DC offset removed, rumble filtered below the high-pass frequency, volume adjusted in
dB). Echo and overlapping speech are not measured.

## Important words
The "important words" field is a chip list; the hidden `#vocabInput` stays the source of truth. Words are split on commas,
semicolons and newlines, de-duplicated case-insensitively, capped at 60 words and 60 characters each. Enter or comma adds,
Backspace on an empty entry removes the last, and pasting text containing a separator adds several at once.
