# Worker: device and model loading (`src/worker.js`)

How the transcription worker decides where to run and which Whisper model to load. The worker runs everything on the
user's device; nothing here is a network service. `resolveModel` is the one exported function; the rest is internal.
`tests/whisper-control-test.mjs` covers decoding control, not this file (it needs a browser or WebGPU).

## Device detection (`detectDevice`)
Runs once and the answer is cached in `device`.
1. `forceCPU` (the `?cpu` URL flag, for testing) → `wasm`, reason `forced`.
2. No `navigator.gpu` in the worker → `wasm`, reason `no-webgpu`.
3. `requestAdapter()` returns nothing → `wasm`, reason `no-adapter`.
4. `requestAdapter()` throws → `wasm`, reason `error`.
5. Otherwise `webgpu`, and `hasF16` records whether the adapter has the `shader-f16` feature.

The reason is kept in `gpuReason` so the page can explain to the person why it is on the CPU. A fifth reason,
`load-failed`, is set later when a GPU was found but the models would not run on it.

## Which weights (`asrOptions`)
| device | model | dtype |
|---|---|---|
| WebGPU, `turbo`, `turboVariant === 'q4f16'`, f16 available | large-v3-turbo | encoder and decoder both `q4f16` (about 565 MB) |
| WebGPU, anything else | any | encoder `fp16` if f16 is available **or** the model is `turbo`, else `fp32`; decoder `q4` |
| CPU (`wasm`) | any | `q8` |

`turboVariant` is `q4f16` by default; the choice was made by measuring word error rate (see the README).

## Which model (`resolveModel(mode, dev, override)`)
- An explicit `override` wins, with one exception: `turbo` on anything but WebGPU becomes `small`, because turbo needs
  minutes per 30 s of audio on a CPU.
- Mode `fast` → `base`.
- Otherwise (Best Accuracy) → `turbo` on WebGPU, `small` on CPU.

## Loading (`loadModels`)
- The ASR pipeline is cached under the key `model:device:turboVariant`; asking for the same combination again reuses it.
- If loading on WebGPU throws, the worker says "WebGPU failed, falling back to CPU…", switches `device` to `wasm`, sets
  `gpuReason = 'load-failed'`, re-resolves the model for the CPU (turbo becomes small) and loads again. A CPU failure
  is rethrown.
- With speaker labels on, the pyannote segmentation model and the WeSpeaker embedding model are loaded next, each
  through `loadOnBestDevice`: try WebGPU (`fp32`), and on any error warn and load on the CPU (segmentation `fp32`,
  embeddings `q8`). They are loaded once and kept.
- When the second speaker check is on (`doubleCheck`), its files are only *downloaded* here, so the first-time
  download is part of "Get ready". `nemotronFilesFor(dev, hasF16, deviceMemory)` lists them; an entry that is an array
  of alternatives is tried in order and the first that downloads wins. A failed download is a warning, not an error:
  the first speaker model's result is used instead.

## Model files and the cache
Models come from Hugging Face (`onnx-community/whisper-*`, `pyannote-segmentation-3.0`,
`wespeaker-voxceleb-resnet34-LM`). When the Cache API exists the worker installs `chunkedCache(env.cacheKey)`, which
stores files above Chromium's 256 MiB per-entry limit (the turbo encoder) in parts, so they download once, not on
every visit. See [model-cache.md](model-cache.md).

## Switching the second speaker check off
`SPEAKER_DOUBLE_CHECK` is `true` unless the build sets `VITE_SPEAKER_CHECK=off`. Opening a page with `?speakers=v1`
compares against the first model alone in one browser. See [speaker-check.md](speaker-check.md).
