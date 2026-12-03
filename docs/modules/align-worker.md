# The alignment worker: `src/align-worker.js`

A Web Worker that places the words of one paragraph in time so that clicking a sentence can seek to the right moment
(`src/lib/sentence-timing.js` is the caller). It does **forced alignment**: it can only place the words it is given and
never transcribes again. Everything runs on the device; nothing is uploaded.

## Messages
| direction | message | meaning |
|---|---|---|
| in | `{ type: 'align', id, audio, words, context, start, plain }` | `audio` is 16 kHz mono `Float32Array`; `words` is the context words followed by the paragraph's words, with `context` telling how many come first; `start` is seconds from the clip start where the speaker turn begins; `plain: true` is used for speaker-split word times |
| out | `{ type: 'loaded', device, dtype, onset }` | sent once, after the model loads: which device/precision won and whether the onset head is active |
| out | `{ type: 'aligned', id, words, prevEnd }` | `words` is `[word, start, end]` (seconds, 3 decimals) or `null` for a word that could not be placed; `prevEnd` is where the context speech ended, or `null` |
| out | `{ type: 'failed', id, message }` | any error while loading or aligning; the worker keeps serving later requests |

## How a request is handled
1. Requests go into a queue and are processed **one at a time** (`busy` flag); each finished request starts the next.
2. `load()` runs on first use: the `Xenova/wav2vec2-base-960h` processor, then the model for the first `[device, dtype]`
   pair from `timingPlan()` that loads (`src/lib/timing-plan.js`), then the onset head weights from
   `/models/onset-head-v1.bin` (a missing file simply means no head), then the tokenizer vocabulary.
3. The model's letter scores are turned into a per-frame log-softmax (20 ms frames) and `alignParagraph` from
   `src/lib/ctc-align.js` places the words. The previous paragraph's last words are aligned first as context, so speech
   before the paragraph is not blamed on its first word.
4. With the onset head and the hidden layer present (and not `plain`), `refineStarts` moves each start to where the word most
   likely begins. Otherwise the plain aligned starts are returned.

## Hidden-layer trick
The head needs an inner layer of the same model. `env.fetch` and a custom cache wrapper intercept the model file
(`model.onnx` or `model_fp16.onnx`) and add one output with `withExtraOutput` (`src/lib/onnx-output.js`) as it is loaded, so
no modified copy is hosted. Cached files are stored in `chunkedCache` (`src/engine/model-cache.js`).

Related guides: [timing-plan.md](timing-plan.md), [onset-head.md](onset-head.md), [onnx-output.md](onnx-output.md),
[sentence-timing.md](sentence-timing.md), [word-timing.md](word-timing.md).
