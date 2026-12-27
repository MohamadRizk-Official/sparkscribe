// paragraphIndexAt and envelopeFromSamples (src/lib/breath.js): time lookup tolerance and sample scaling.
import assert from 'node:assert/strict';
import { paragraphIndexAt, envelopeFromSamples, ENV_HZ } from '../src/lib/breath.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const segs = [{ start: 0 }, { start: 10 }, { start: 20 }];
ok(paragraphIndexAt(segs, -1) === -1, 'a time before the first paragraph belongs to none');
ok(paragraphIndexAt(segs, 0) === 0, 'time zero is the first paragraph');
ok(paragraphIndexAt(segs, 9.96) === 1, 'a time within 0.05 s before a start counts as that paragraph');
ok(paragraphIndexAt(segs, 9.94) === 0, 'a time more than 0.05 s before a start stays in the previous paragraph');
ok(paragraphIndexAt(segs, 999) === 2, 'a time after the last start is the last paragraph');
ok(paragraphIndexAt([], 5) === -1, 'no paragraphs gives -1');

ok(ENV_HZ === 20, 'the envelope has 20 values a second');
ok(envelopeFromSamples(new Float32Array(16000)).length === ENV_HZ, 'one second of samples gives 20 values');
ok(envelopeFromSamples(new Float32Array(799)).length === 0, 'less than one frame gives an empty envelope');
ok(envelopeFromSamples(new Float32Array(1600)).every((v) => v === 0), 'silence is 0');
const full = envelopeFromSamples(new Float32Array(1600).fill(1));
ok(full.every((v) => v === 225), 'a full-scale constant signal is 225');
const half = envelopeFromSamples(new Float32Array(1600).fill(0.5));
ok(half[0] < full[0], 'a quieter signal gives a lower value');
const int16 = envelopeFromSamples(new Int16Array(1600).fill(16384), 16000, 1 / 32768);
ok(int16[0] === half[0], '16-bit samples with the 1/32768 scale match the same level as floats');
const loud = envelopeFromSamples(new Float32Array(1600).fill(1000));
ok(loud.every((v) => v === 255), 'values are capped at 255');

console.log(`\n${pass} checks passed`);
