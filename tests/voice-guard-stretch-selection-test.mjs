// voiceSamples / centroidsOf (src/engine/voice-guard.js): which stretches fingerprint a voice, and how they combine.
import assert from 'node:assert/strict';
import { voiceSamples, centroidsOf, SAMPLE_MIN_S, SAMPLE_MAX_S, SAMPLES_PER_SPEAKER } from '../src/engine/voice-guard.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

ok(SAMPLE_MIN_S === 1 && SAMPLE_MAX_S === 4 && SAMPLES_PER_SPEAKER === 8, 'sampling constants are 1 s, 4 s and 8 stretches');

const segs = [
  { speaker: 'A', start: 0, end: 0.5 },
  { speaker: 'A', start: 1, end: 3 },
  { speaker: 'A', start: 10, end: 20 },
  { speaker: 'Unknown', start: 30, end: 40 },
  { speaker: 'B', start: 40, end: 42 },
];
const s = voiceSamples(segs);
ok([...s.keys()].join() === 'A,B', 'Unknown speakers are not fingerprinted');
ok(s.get('A').length === 2, 'stretches under one second are skipped');
assert.deepEqual(s.get('A')[0], [{ start: 13, end: 17 }]); pass++; console.log('ok - a long stretch is cut to its middle 4 seconds, longest first');
assert.deepEqual(s.get('A')[1], [{ start: 1, end: 3 }]); pass++; console.log('ok - a stretch shorter than the cap is used whole');

const many = Array.from({ length: 12 }, (_, i) => ({ speaker: 'C', start: i * 10, end: i * 10 + 2 + i * 0.1 }));
ok(voiceSamples(many).get('C').length === 8, 'at most eight stretches per speaker');
ok(voiceSamples(many, { perSpeaker: 3 }).get('C').length === 3, 'the per-speaker cap can be changed');
ok(voiceSamples([{ speaker: 'X', start: 0, end: 1.5 }], { unknown: 'X' }).size === 0, 'the label treated as unknown can be changed');
ok(voiceSamples([]).size === 0, 'no segments give no samples');

const samples = new Map([['A', [[{}], [{}]]], ['B', [[{}]]]]);
const c = centroidsOf(samples, [Float32Array.from([3, 0]), Float32Array.from([1, 0]), Float32Array.from([0, 5])]);
ok(c.get('A')[0] === 1 && c.get('A')[1] === 0, 'a speaker centroid is the normalised sum of their embeddings');
ok(c.get('B')[0] === 0 && c.get('B')[1] === 1, 'the next speaker takes the following embeddings in order');
ok(centroidsOf(new Map([['A', [[{}]]]]), []).size === 0, 'a speaker whose embeddings are missing gets no centroid');

console.log(`\n${pass} checks passed`);
