// timeClip (src/engine/word-timing.js): word times for a transcript line from a speech model's letter scores, with the
// model and processor replaced by small stand-ins (no download, no GPU). Letters are 20 ms apart.
//   node tests/word-timing-test.mjs
import assert from 'node:assert/strict';
import { timeClip } from '../src/engine/word-timing.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const vocab = { '<pad>': 0, '|': 1, A: 2, B: 3, C: 4 };
const V = 5;
// frames: which token the model hears in each 20 ms frame (0 = blank)
const heard = [0, 0, 2, 2, 0, 3, 3, 0, 0, 1, 0, 4, 4, 0, 0, 0];
function logits(frames, type = 'float32') {
  const d = new Float32Array(frames.length * V).fill(-8);
  frames.forEach((tok, t) => { d[t * V + tok] = 8; });
  const out = { type, dims: [1, frames.length, V], data: d, to(kind) { out.convertedTo = kind; return { type: kind, dims: out.dims, data: d }; } };
  return out;
}
const timing = (l) => ({ processor: async (audio) => ({ audio }), model: async () => ({ logits: l }), vocab });
const audio = new Float32Array(16000);

const l1 = logits(heard);
let r = await timeClip(timing(l1), { audio, offset: 0, words: ['AB', 'C'] });
ok(r.length === 2 && r.every((x) => x && typeof x.s === 'number' && typeof x.e === 'number'), 'one { s, e } per word');
ok(r[0].s >= 0 && r[0].s < r[0].e && r[0].e <= r[1].s + 1e-9 && r[1].s < r[1].e, 'each word starts before it ends, and the words are in order');
ok(Math.abs(r[0].s - 0.04) < 0.045 && Math.abs(r[1].s - 0.22) < 0.07, `word starts land near where the letters are heard (${r[0].s.toFixed(2)}, ${r[1].s.toFixed(2)} s)`);
ok(r[1].e <= heard.length * 0.02 + 1e-9, 'no word ends after the clip');

// the clip's offset in the recording is added to every time
const shifted = await timeClip(timing(logits(heard)), { audio, offset: 12.5, words: ['AB', 'C'] });
ok(shifted.every((x, i) => Math.abs(x.s - (r[i].s + 12.5)) < 1e-9 && Math.abs(x.e - (r[i].e + 12.5)) < 1e-9), 'the clip offset is added to starts and ends');

// a word with no letters the model knows is null; the others are still timed
const mixed = await timeClip(timing(logits(heard)), { audio, offset: 0, words: ['AB', '42', 'C'] });
ok(mixed.length === 3 && mixed[1] === null && mixed[0] && mixed[2], 'a number gets null while its neighbours are timed');
ok((await timeClip(timing(logits(heard)), { audio, offset: 0, words: [] })).length === 0, 'no words give no times');
const tooLong = await timeClip(timing(logits([0, 2, 0])), { audio, offset: 0, words: ['ABC', 'ABC'] });
ok(tooLong.every((x) => x === null), 'more letters than frames cannot be placed: all null');

// half-precision scores are converted to full precision first
const half = logits(heard, 'float16');
const rh = await timeClip(timing(half), { audio, offset: 0, words: ['AB', 'C'] });
ok(half.convertedTo === 'float32', 'float16 logits are converted with .to("float32")');
ok(rh.every((x, i) => Math.abs(x.s - r[i].s) < 1e-9), 'and give the same times as full precision');
const full = logits(heard);
await timeClip(timing(full), { audio, offset: 0, words: ['AB'] });
ok(full.convertedTo === undefined, 'float32 logits are used as they are');

// the processor is given the clip audio
let given = null;
await timeClip({ ...timing(logits(heard)), processor: async (a) => { given = a; return {}; } }, { audio, offset: 0, words: ['AB'] });
ok(given === audio, 'the processor receives the audio of the clip');

console.log(`\n${pass} checks passed`);
