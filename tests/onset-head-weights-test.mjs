// The word-onset head's weights file (src/lib/onset-head.js): halfToFloat on special values, the expected number of weights, how loadOnsetHead splits them, and that an all-zero head scores every frame 0.
import assert from 'node:assert/strict';
const O = await import(new URL('../src/lib/onset-head.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(O.halfToFloat(0x3c00) === 1 && O.halfToFloat(0xbc00) === -1 && O.halfToFloat(0x4000) === 2, 'half-precision 1, -1 and 2 are read exactly');
ok(O.halfToFloat(0) === 0 && Object.is(O.halfToFloat(0x8000), -0), 'zero and negative zero');
ok(O.halfToFloat(0x7bff) === 65504, 'the largest half-precision number is 65504');
ok(O.halfToFloat(0x0001) === 2 ** -24, 'the smallest subnormal number is 2^-24');
ok(O.halfToFloat(0x7c00) === Infinity && O.halfToFloat(0xfc00) === -Infinity && Number.isNaN(O.halfToFloat(0x7e00)), 'infinities and NaN');
ok(Math.abs(O.halfToFloat(0x3555) - 1 / 3) < 1e-3, '0x3555 is about one third');

ok(O.WEIGHT_COUNT === 96 * 768 + 96 + 64 * 96 * 9 + 64 + 64 * 5 + 1, 'the weight count follows from the layer sizes');
assert.throws(() => O.loadOnsetHead(new ArrayBuffer(4)), /expected 129505/);
ok(true, 'a weights file of the wrong length is refused with the expected count in the message');

const head = O.loadOnsetHead(new ArrayBuffer(O.WEIGHT_COUNT * 2));
const sizes = Object.fromEntries(Object.entries(head).map(([k, v]) => [k, v.length]));
ok(JSON.stringify(sizes) === JSON.stringify({ W1: 73728, b1: 96, C1: 55296, c1: 64, C2: 320, c2: 1 }), 'the weights are split into W1, b1, C1, c1, C2 and c2 of the right sizes');

const scores = O.onsetScores(head, new Float32Array(768 * 3), 3);
ok(scores.length === 3 && [...scores].every((v) => v === 0), 'an all-zero head gives a score of 0 for every frame');
ok(O.onsetScores(head, new Uint16Array(768 * 2).fill(0x3c00), 2).length === 2, 'half-precision features are accepted too');
ok(O.onsetScores(head, new Float32Array(0), 0).length === 0, 'no frames give no scores');

console.log(`\n${pass} checks passed`);
