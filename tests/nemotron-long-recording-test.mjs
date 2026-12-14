// nemotronDiarize (src/engine/nemotron.js) on a recording longer than one chunk (340 encoder frames, 27.2 s): the speaker cache fills,
// is compressed and carried into the next chunk, yet every chunk's logits still land at the right place in the recording.
// Stand-in ONNX sessions: each embedding row holds its own frame number, and the step model switches speaker 0 on for rows
// whose number is in a chosen range, so a wrong offset anywhere in the cache / chunk bookkeeping moves the segment.
import assert from 'node:assert/strict';
const { nemotronDiarize } = await import(new URL('../src/engine/nemotron.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const NMEL = 128, NBIN = 257, H = 512, K = 8, SUB = 8, CHUNK = 340, CACHE = 264;
const mel = new Float32Array(NMEL * NBIN);
const silence = new Float32Array(H); // row value 0: the "silence" slot in the cache
class Tensor { constructor(type, data, dims) { this.type = type; this.data = data; this.dims = dims; } }
const ort = { Tensor };

// row i (1-based so it differs from silence) of the embeddings holds i + 1
function sessions(seconds, speakerRows) {
  const T = Math.ceil(Math.floor((seconds * 16000) / 160) / SUB);
  const calls = { stepRows: [] };
  return {
    T, calls,
    embed: { run: async () => { const d = new Float32Array(T * H); for (let i = 0; i < T; i++) d[i * H] = i + 1; return { embeds: new Tensor('float32', d, [1, T, H]) }; } },
    step: { run: async ({ embeds }) => {
      const rows = embeds.dims[1];
      calls.stepRows.push(rows);
      const lg = new Float32Array(rows * SUB * K).fill(-4);
      for (let r = 0; r < rows; r++) {
        const v = embeds.data[r * H] - 1; // the frame this row came from (-1 for a silence slot)
        if (v >= speakerRows[0] && v < speakerRows[1]) for (let s = 0; s < SUB; s++) lg[(r * SUB + s) * K] = 4;
      }
      return { logits: new Tensor('float32', lg, [1, rows * SUB, K]) };
    } },
  };
}

const seconds = 70; // 875 encoder frames: three chunks
const s = sessions(seconds, [200, 600]);
const progress = [];
const segs = await nemotronDiarize(new Float32Array(seconds * 16000), { ort, mel, silence, embed: s.embed, step: s.step, onProgress: (a, b) => progress.push([a, b]) });

ok(s.T === 875 && s.calls.stepRows.length === 3, '70 s of audio is 875 encoder frames, read in three chunks');
ok(progress.map((p) => p[0]).join() === '340,680,875' && progress.every((p) => p[1] === 875), 'progress counts 340, 680 and then all 875 frames');
ok(s.calls.stepRows[0] === CHUNK + 40, 'the first chunk is 340 frames plus 40 frames of right context, with no cache yet');
ok(s.calls.stepRows[1] <= CACHE + 40 + CHUNK + 40 && s.calls.stepRows[1] > CHUNK, 'the second chunk carries the cache and the recent frames in front of it');
ok(s.calls.stepRows[1] >= CACHE, 'the cache was filled by the first chunk');
ok(s.calls.stepRows.every((n) => n <= CACHE + 40 + CHUNK + 40), 'the cache stays bounded: no step call grows with the length of the recording');
ok(segs.length === 1 && segs[0].speaker === 'S0', 'one speaker, one stretch, across the chunk boundary');
ok(segs[0].start === 16 && segs[0].end === 48, 'frames 200–599 are 16.00–48.00 s, so each chunk\'s logits were placed at their own offset');

// speech that begins exactly where the second chunk begins, and speech in the last (short) chunk
let s2 = sessions(seconds, [CHUNK, CHUNK + 10]);
let r = await nemotronDiarize(new Float32Array(seconds * 16000), { ort, mel, silence, embed: s2.embed, step: s2.step });
ok(r.length === 1 && r[0].start === 27.2 && r[0].end === 28, 'speech from the first row of the second chunk starts at 27.20 s');
s2 = sessions(seconds, [680, 875]);
r = await nemotronDiarize(new Float32Array(seconds * 16000), { ort, mel, silence, embed: s2.embed, step: s2.step });
ok(r.length === 1 && r[0].start === 54.4 && r[0].end === 70, 'speech through the end of the short last chunk closes at the end of the audio');

// a recording of exactly two chunks of frames still reads in order
s2 = sessions(54.4, [0, 680]);
r = await nemotronDiarize(new Float32Array(54.4 * 16000), { ort, mel, silence, embed: s2.embed, step: s2.step });
ok(s2.calls.stepRows.length === 2 && r.length === 1 && r[0].start === 0 && r[0].end === 54.4, 'two full chunks: two step calls and one segment covering all of it');

console.log(`\n${pass} checks passed`);
