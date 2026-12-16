// The word-onset head (onsetScores in src/lib/onset-head.js) with real, non-zero weights: hand-computed scores and the receptive field.
// A hand-wired head scores gelu(gelu(x)); a frame's score depends only on the six frames either side; interior scores ignore where the clip starts; float16 matches float32.
import assert from 'node:assert/strict';
const O = await import(new URL('../src/lib/onset-head.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-5) => Math.abs(a - b) < e;

// an accurate GELU, independent of the module's erf approximation (Taylor series for erf)
const erf = (x) => { let s = 0, term = x; for (let n = 0; n < 40; n++) { s += term / (2 * n + 1); term = (-term * x * x) / (n + 1); } return (2 / Math.sqrt(Math.PI)) * s; };
const gelu = (x) => 0.5 * x * (1 + erf(x / Math.SQRT2));

const blank = () => O.loadOnsetHead(new ArrayBuffer(O.WEIGHT_COUNT * 2));
const make = (set) => { const h = blank(); set(h); return h; };

// ---- hand-built head: output = gelu(gelu(feature 0)), only the centre taps wired
{
  const head = make((h) => { h.W1[0] = 1; h.C1[(0 * O.P + 0) * O.K1 + 4] = 1; h.C2[0 * O.K2 + 2] = 1; });
  const x = new Float32Array(3 * O.HIDDEN);
  x[0] = 1; x[O.HIDDEN] = -2; x[2 * O.HIDDEN] = 0;
  const out = O.onsetScores(head, x, 3);
  ok(near(out[0], gelu(gelu(1))) && near(out[1], gelu(gelu(-2))) && near(out[2], 0), 'a head wired to one feature scores gelu(gelu(x)) per frame');
  ok(out[1] < 0 && out[1] > -0.2 && out[0] > 0.6, 'GELU lets a little of a negative value through and a positive one almost unchanged');
}

// ---- hand-built head with a time tap: the score of frame t reads the projection of frame t+1
{
  const head = make((h) => { h.W1[0] = 1; h.C1[(0 * O.P + 0) * O.K1 + 5] = 1; h.C2[0 * O.K2 + 2] = 1; }); // tap 5 = one frame later
  const x = new Float32Array(4 * O.HIDDEN);
  x[2 * O.HIDDEN] = 3; // only frame 2 has a feature
  const out = O.onsetScores(head, x, 4);
  ok(near(out[1], gelu(gelu(3))) && near(out[0], 0) && near(out[2], 0) && near(out[3], 0), 'the first convolution reads the NEXT frame at its later tap: the score appears one frame before the feature');
}

// ---- random head: receptive field and context independence
let seed = 31337;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
const random = make((h) => { for (const k of ['W1', 'b1', 'C1', 'c1', 'C2', 'c2']) for (let i = 0; i < h[k].length; i++) h[k][i] = rnd() * (k === 'W1' ? 0.2 : 0.5); });
const N = 40;
const feats = Float32Array.from({ length: N * O.HIDDEN }, () => rnd() * 2);
const base = O.onsetScores(random, feats, N);
ok(base.length === N && base.some((v) => v !== 0) && base.every(Number.isFinite), 'random weights give finite, non-trivial scores');

const poked = Float32Array.from(feats);
for (let j = 0; j < O.HIDDEN; j++) poked[20 * O.HIDDEN + j] += 1;
const after = O.onsetScores(random, poked, N);
const changed = [...after].map((v, t) => (v !== base[t] ? t : -1)).filter((t) => t >= 0);
ok(changed.length > 0 && changed.every((t) => Math.abs(t - 20) <= 6), `changing frame 20 only changes scores of frames within 6 of it (${changed[0]}..${changed.at(-1)})`);
ok(changed.includes(14) || changed.includes(26) || (changed.includes(15) && changed.includes(25)), 'the effect reaches the edge of the receptive field (the two convolutions span 6 frames each way)');

const cut = O.onsetScores(random, feats.slice(3 * O.HIDDEN), N - 3);
let same = 0, compared = 0;
for (let t = 3 + 6; t < N - 6; t++) { compared++; if (near(base[t], cut[t - 3], 1e-4)) same++; }
ok(compared > 20 && same === compared, 'scores away from the clip edges do not depend on where the clip starts');
let edgeDiffers = false;
for (let t = 3; t < 3 + 6; t++) if (!near(base[t], cut[t - 3], 1e-6)) edgeDiffers = true;
ok(edgeDiffers, 'frames near the start of a clip see zero padding, so they differ from the same frames with real context before them');

// ---- float16 features equal float32 features of the same values
const halfOf = (v) => { // encode normal-range values to float16 bits for the test (round to nearest, no subnormals needed)
  const f = new Float32Array([v]), u = new Uint32Array(f.buffer)[0];
  const sign = (u >>> 16) & 0x8000, exp = ((u >>> 23) & 0xff) - 127 + 15, man = (u >>> 13) & 0x3ff;
  return exp <= 0 ? sign : sign | (exp << 10) | man;
};
{
  const M = 6, h16 = new Uint16Array(M * O.HIDDEN), f32 = new Float32Array(M * O.HIDDEN);
  for (let i = 0; i < f32.length; i++) { h16[i] = halfOf(feats[i]); f32[i] = O.halfToFloat(h16[i]); }
  const a = O.onsetScores(random, h16, M), b = O.onsetScores(random, f32, M);
  ok([...a].every((v, i) => v === b[i]), 'float16 input gives exactly the scores of the same values decoded to float32');
}

// ---- a wrong-sized weights file is refused with both counts
{
  let msg = '';
  try { O.loadOnsetHead(new ArrayBuffer((O.WEIGHT_COUNT - 1) * 2)); } catch (e) { msg = e.message; }
  ok(msg.includes(String(O.WEIGHT_COUNT - 1)) && msg.includes(String(O.WEIGHT_COUNT)), 'a short weights file is refused, naming the count found and the count expected');
}

console.log(`\n${pass} checks passed`);
