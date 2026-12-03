// embedClips (src/engine/diarize.js): voice fingerprints for stretches of audio, with small stand-ins for the
// feature extractor and the voice model (configureDiarizer hands them over). Checks batching, the 5-second clip each
// voice is cropped or looped to, unit-length output and progress reports.
import assert from 'node:assert/strict';
const D = await import(new URL('../src/engine/diarize.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

class Tensor { constructor(type, data, dims) { this.type = type; this.data = data; this.dims = dims; } }
const seen = []; // the audio the feature extractor was given, one entry per clip
let modelCalls = [];
const configure = (device) => {
  seen.length = 0; modelCalls = [];
  D.configureDiarizer({
    Tensor, embDevice: device,
    // "features": the clip's first sample, so each clip is recognisable in the output
    embProcessor: async (clip) => { seen.push(clip); return { input_features: { dims: [1, 1, 2], data: Float32Array.from([clip[0], 1]) } }; },
    // the "voice model": the fingerprint of each clip is its feature row [first sample, 1] (3 values per row below)
    embModel: async ({ input_features }) => {
      modelCalls.push(input_features.dims);
      const n = input_features.dims[0];
      return { last_hidden_state: { dims: [n, 2], data: input_features.data } };
    },
  });
};
const SR = D.SR;
const audio = new Float32Array(SR * 20).map((_, i) => (i < SR * 10 ? 3 : 4)); // first 10 s: value 3, last 10 s: value 4

configure('wasm');
const out = await D.embedClips(audio, [[{ start: 0, end: 1 }], [{ start: 12, end: 13 }]]);
ok(out.length === 2 && out.every((e) => e instanceof Float32Array && e.length === 2), 'one two-value fingerprint per clip');
ok(seen.length === 2 && seen.every((c) => c.length === SR * 5), 'every clip is exactly 5 seconds long');
ok(seen[0][0] === 3 && seen[1][0] === 4, 'each clip comes from its own stretch of the recording');
ok(seen[0][SR * 5 - 1] === 3, 'a 1-second voice is looped to fill the 5 seconds');
ok(out.every((e) => Math.abs(Math.hypot(...e) - 1) < 1e-6), 'fingerprints are normalised to length 1');
ok(Math.abs(out[0][0] - 3 / Math.hypot(3, 1)) < 1e-6 && Math.abs(out[0][1] - 1 / Math.hypot(3, 1)) < 1e-6, 'the values keep their proportion (3:1 becomes about 0.95:0.32)');

// clips are batched 4 at a time on the processor, 16 at a time on the GPU
const lists = Array.from({ length: 9 }, () => [{ start: 0, end: 1 }]);
configure('wasm');
await D.embedClips(audio, lists);
ok(modelCalls.map((d) => d[0]).join() === '4,4,1', 'on wasm, 9 clips go through the model as 4 + 4 + 1');
configure('webgpu');
await D.embedClips(audio, lists);
ok(modelCalls.map((d) => d[0]).join() === '9', 'on the GPU, 9 clips go through in one batch of up to 16');

// progress is reported after every batch
configure('wasm');
const progress = [];
await D.embedClips(audio, lists, (done, total) => progress.push([done, total]));
ok(JSON.stringify(progress) === '[[4,9],[8,9],[9,9]]', 'progress counts clips done out of the total after each batch');

// nothing to do
configure('wasm');
ok((await D.embedClips(audio, [])).length === 0 && modelCalls.length === 0, 'no clips: no model call and an empty list');

// a voice with no audio in range: a silent clip (all zeros) is fingerprinted rather than failing
configure('wasm');
const empty = await D.embedClips(audio, [[{ start: 100, end: 101 }]]);
ok(seen[0].every((v) => v === 0) && empty.length === 1, 'a stretch outside the recording becomes silence, not an error');

console.log(`\n${pass} checks passed`);
