# Worker: messages and the order of a run (`src/worker.js`)

The transcription worker talks to the page (`src/main.js`) with `postMessage`. This is the contract, read from the
worker's code. The accuracy lab (`src/pages/eval.js`) uses the same messages.

## Messages to the worker
### `{ type: 'detect', forceCPU }`
Replies with one `device` message and does nothing else. Used to show "GPU / CPU" before a run.

### `{ type: 'run', audio, ... }`
`audio` is the 16 kHz mono `Float32Array`. Options and defaults:

| field | default | meaning |
|---|---|---|
| `mode` | `'best'` | `'fast'` or `'best'` (see [worker-model-loading.md](worker-model-loading.md)) |
| `model` | `''` | explicit model override (`tiny`, `base`, `small`, `turbo`) |
| `diarize` | `true` | speaker labels on or off |
| `numSpeakers` | `0` | 0 = automatic, otherwise the chosen count |
| `vocabulary` | `[]` | "important words" for the Whisper prompt |
| `preprocess` | `true` | clean the working copy (DC offset, 70 Hz high-pass, level) |
| `secondPass` | `mode === 'best'` | retry doubtful clips |
| `speakerCheck` | `true` | `false` = first speaker model only (`?speakers=v1`) |
| `pageTiming` | `false` | the page times sentences, so speaker splits are done there afterwards |
| `turboVariant`, `debug`, `trace`, `timestamps` | – | accuracy-lab switches |

Any message with another `type` is ignored.

## Messages from the worker
| `type` | payload | when |
|---|---|---|
| `status` | `text` | human-readable progress ("Transcribing… 40% …") |
| `stage` | `stage`: `analyze`, `load`, `speakers`, `run`, `review` | the run entered a new phase (`review` = re-checking doubtful parts) |
| `quality` | `quality`, `preprocessing` | right after the audio analysis |
| `progress` | model download progress fields | while model files download |
| `device` | `device` (`webgpu`/`wasm`), `reason`, `f16Speakers` | after `detect`, and again after the models load |
| `language` | `language: 'en'`, `languages: ['en']` | before transcription (English only) |
| `run-progress` | `done`, `total` (and `part: 'review'` during retries) | seconds of audio finished |
| `debug` | `speakers` | only when `debug` was set: first, second, combined, guarded results |
| `complete` | `lines`, `speakerRefine`, `language`, `ms`, `device`, `stats` | the transcript is ready |
| `error` | `message`, `stack` | anything in the run threw |

## Order of a run
1. **analyze**: `analyzeAudio`, then `preprocess` unless switched off; `quality` is posted.
2. **load**: pick the model, load models. The second speaker check is on only when *all* hold: `SPEAKER_DOUBLE_CHECK`,
   `speakerCheck`, `diarize`, mode `best`, `numSpeakers !== 1`, `numSpeakers <= MAX_PEOPLE`, and enough device memory
   (`enoughMemory`).
3. **speakers**: `diarize(audio, numSpeakers)`, or "Detecting speech…" when labels are off. Then, if the check is on,
   `runSpeakerCheck` → `combineSpeakers` → `mergeSameVoices` (the same-voice guard) → `useCombined`. Any failure keeps
   the first model's result and records `combined: { failed: true }` in the stats.
4. **turns**: `buildTurns` ([worker-turn-building.md](worker-turn-building.md)). **No turns** (silence or noise only)
   posts `complete` with `lines: []` and `stats.noSpeechFound: true`. That is a result, not an error, and no words are
   ever invented.
5. **run**: batch size is 16 for small models on WebGPU, 4 for `turbo`/`small` on WebGPU, 2 on the CPU. `transcribeTurns`
   decodes ([worker-whisper-decoding.md](worker-whisper-decoding.md)); `mergeSplitPieces` removes doubled overlap words.
6. **lines**: a result becomes a line unless it is empty, judged no-speech, or a stock hallucination phrase on a clip
   under 3 s. Each line has `start`, `end`, `speaker`, `text`, `language: 'en'`, and `uncertain`
   (log-probability below -1.0, or a cut loop). The page shows `uncertain` as "worth double-checking", never as a
   percentage.
7. **who said each word**: when the combined result was used, `assignSpeakers` relabels the lines (see
   [worker-speaker-assignment.md](worker-speaker-assignment.md)).

## `stats` in `complete`
`mode`, `model`, `turboVariant` (turbo only), `turns`, `hardSplits`, `cleanSplits`, `overlapWordsRemoved`, `loopsCut`,
`loopWordsRemoved`, `droppedAsNoSpeech`, `vocabularyTokens`, `retried`, `improved`, `uncertain`, a `confidence` summary
(min, 10th percentile and median of average log-probability, and the largest compression ratio), `preprocessing`, and
`speakers` (diarization stats). With `trace` on, per-turn and per-attempt detail is added for the lab.
