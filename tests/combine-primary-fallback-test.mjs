// combineSpeakers (src/engine/combine.js): which engine decides each stretch, and how speakers are renumbered.
import assert from 'node:assert/strict';
import { combineSpeakers } from '../src/engine/combine.js';

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };
const seg = (start, end, speaker) => ({ start, end, speaker });

eq(combineSpeakers([seg(0, 5, 'A')], [], 5), [seg(0, 5, 'SPEAKER_00')], 'the primary alone is used and renamed SPEAKER_00');
eq(combineSpeakers([], [seg(0, 5, 'Z')], 5), [seg(0, 5, 'SPEAKER_00')], 'the secondary alone fills in where the primary names nobody');
eq(combineSpeakers([seg(0, 3, 'B'), seg(3, 6, 'A')], [], 6), [seg(0, 3, 'SPEAKER_00'), seg(3, 6, 'SPEAKER_01')], 'speakers are numbered in order of first appearance, not by their original names');
eq(combineSpeakers([seg(0, 4, 'A')], [seg(0, 4, 'Z')], 8), [seg(0, 4, 'SPEAKER_00')], 'agreeing engines give one speaker');
eq(combineSpeakers([seg(0, 4, 'A'), seg(2, 6, 'B')], [seg(0, 6, 'Z')], 6), [seg(0, 4, 'SPEAKER_00'), seg(4, 6, 'SPEAKER_01')], 'where the primary names two people at once the secondary decides, translated into the primary\'s speaker');
eq(combineSpeakers([], [seg(0, 4, 'U')], 4, { unknown: 'U' }), [seg(0, 4, 'U')], 'speech the secondary marks unknown stays unknown');
eq(combineSpeakers([], [], 0), [], 'no speech and no duration gives no segments');
eq(combineSpeakers([], [], 5), [], 'a silent recording gives no segments');

const out = combineSpeakers([seg(0, 2, 'A'), seg(2, 4, 'B'), seg(4, 6, 'A')], [], 6);
assert.ok(out.every((s, i) => i === 0 || s.start >= out[i - 1].end - 1e-9)); pass++; console.log('ok - the combined segments do not overlap');
assert.equal(out.length, 3); pass++; console.log('ok - alternating speakers stay three separate turns');
assert.equal(out[0].speaker, out[2].speaker); pass++; console.log('ok - the same person keeps the same label across turns');

console.log(`\n${pass} checks passed`);
