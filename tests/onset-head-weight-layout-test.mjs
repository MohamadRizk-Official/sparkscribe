// The word-onset head file format (src/lib/onset-head.js): float16 decoding at its edges and how loadOnsetHead cuts the weights into six parts.
// Also that scores for early frames do not change when more frames follow, apart from the last six.
import assert from 'node:assert/strict';
const O = await import(new URL('../src/lib/onset-head.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- float16 decoding
ok(O.halfToFloat(0x0001) === 2 ** -24 && O.halfToFloat(0x03ff) === 1023 * 2 ** -24, 'the smallest and largest subnormal halves decode exactly');
ok(O.halfToFloat(0x0400) === 2 ** -14, 'the smallest normal half is 2^-14');
ok(O.halfToFloat(0x7bff) === 65504 && O.halfToFloat(0xfbff) === -65504, 'the largest finite half is 65504, with its sign');
ok(O.halfToFloat(0x7c00) === Infinity && O.halfToFloat(0xfc00) === -Infinity, 'exponent 31 with no fraction is infinity');
ok(Number.isNaN(O.halfToFloat(0x7e00)) && Number.isNaN(O.halfToFloat(0x7c01)), 'exponent 31 with a fraction is NaN');
ok(Object.is(O.halfToFloat(0x8000), -0) && Object.is(O.halfToFloat(0x0000), 0), 'negative zero keeps its sign');
ok(O.halfToFloat(0x3c00) === 1 && O.halfToFloat(0xc000) === -2 && O.halfToFloat(0x3555) === 0.333251953125, 'ordinary values: 1, -2 and the half closest to one third');
let monotonic = true;
for (let h = 0; h < 0x7bff; h++) if (!(O.halfToFloat(h + 1) > O.halfToFloat(h))) monotonic = false;
ok(monotonic, 'positive halves increase strictly with their bit pattern (no gaps in the decoding)');

// ---- layout of the weights file
ok(O.WEIGHT_COUNT === 768 * 96 + 96 + 64 * 96 * 9 + 64 + 64 * 5 + 1, 'the file holds W1, b1, C1, c1, C2 and c2 in that size');
const bits = new Uint16Array(O.WEIGHT_COUNT);
const sizes = [O.P * O.HIDDEN, O.P, O.C * O.P * O.K1, O.C, O.C * O.K2, 1];
const marks = [0x3c00, 0x4000, 0x4200, 0x4400, 0x4500, 0x4600]; // 1, 2, 3, 4, 5, 6
let o = 0;
sizes.forEach((n, k) => { bits.fill(marks[k], o, o + n); o += n; });
const head = O.loadOnsetHead(bits.buffer);
const parts = [head.W1, head.b1, head.C1, head.c1, head.C2, head.c2];
ok(parts.map((p) => p.length).join() === sizes.join(), 'each part has its documented length');
ok(parts.every((p, k) => p.every((v) => v === k + 1)), 'each part holds exactly the stretch of the file that belongs to it, in order');
ok(parts.every((p) => p instanceof Float32Array) && parts.every((p) => p.buffer === parts[0].buffer), 'the parts are views of one Float32Array');
const before = bits.slice();
O.loadOnsetHead(bits.buffer);
ok(bits.every((v, i) => v === before[i]), 'loading does not change the file bytes it was given');
let msgs = [];
for (const n of [0, 1, O.WEIGHT_COUNT + 1]) { try { O.loadOnsetHead(new Uint16Array(n).buffer); } catch (e) { msgs.push(e.message); } }
ok(msgs.length === 3 && msgs.every((m) => m.includes('expected ' + O.WEIGHT_COUNT)), 'an empty, short or long file is rejected with the expected count in the message');

// ---- early scores do not depend on later frames beyond the six-frame reach
let seed = 99;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
const small = new Uint16Array(O.WEIGHT_COUNT);
for (let i = 0; i < small.length; i++) small[i] = 0x3000 + (Math.floor((rnd() + 0.5) * 64) & 63); // small positive values
const h2 = O.loadOnsetHead(small.buffer);
const feats = new Float32Array(30 * O.HIDDEN).map(() => rnd());
const short = O.onsetScores(h2, feats.subarray(0, 20 * O.HIDDEN), 20);
const full = O.onsetScores(h2, feats, 30);
ok(short.length === 20 && full.length === 30, 'one score per frame whatever the length');
ok([...short].slice(0, 14).every((v, t) => Math.abs(v - full[t]) < 1e-5), 'the first 14 of 20 scores are the same with 10 more frames after them');
ok(Math.abs(short[19] - full[19]) > 1e-9, 'while the last frames do change, because they had zero padding instead of real neighbours');

console.log(`\n${pass} checks passed`);
