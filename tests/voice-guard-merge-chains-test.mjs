// mergeSameVoices and centroidsOf (src/engine/voice-guard.js) on the cases that are easy to get wrong: a chain of
// similar voices, the threshold itself, who keeps the name, and speakers with no fingerprint. Voices are small
// hand-made unit vectors, so every similarity can be checked by hand.
import assert from 'node:assert/strict';
import { mergeSameVoices, centroidsOf } from '../src/engine/voice-guard.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const S = (start, end, speaker) => ({ start, end, speaker });
const u = (x, y) => { const n = Math.hypot(x, y); return Float32Array.from([x / n, y / n]); };

// A and B are close, B and C are close, A and C less so
const voices = () => new Map([['A', u(1, 0)], ['B', u(1, 0.3)], ['C', u(1, 0.6)]]);
const segs = () => [S(0, 10, 'A'), S(10, 15, 'B'), S(15, 18, 'C')];

// ---- the most similar pair goes first, then everything is compared again
let r = mergeSameVoices(segs(), voices(), 0.95);
ok(r.merged.length === 1 && r.merged[0].from === 'C' && r.merged[0].into === 'B', 'at 0.95 only the closest pair (B, C) is merged; the one with more speech keeps the name');
ok(r.merged[0].similarity === 0.969, 'the similarity is reported to three decimals');
ok(r.segments.map((s) => s.speaker).join() === 'A,B' && r.segments[1].start === 10 && r.segments[1].end === 18, 'C\'s stretch is renamed B and joined to B\'s touching stretch');
r = mergeSameVoices(segs(), voices(), 0.9);
ok(r.merged.map((m) => `${m.from}>${m.into}`).join() === 'C>B,B>A', 'at 0.9 the joined voice (B+C) is compared again and joins A as well');
ok(r.merged[1].similarity === 0.927, '…using the speech-weighted mean of B and C, not B alone');
ok(r.segments.length === 1 && r.segments[0].speaker === 'A' && r.segments[0].end === 18, 'everything ends up as one speaker, one segment');

// ---- the threshold is inclusive; above it nothing is merged
r = mergeSameVoices([S(0, 1, 'A'), S(1, 2, 'B')], new Map([['A', u(1, 0)], ['B', u(1, 0)]]), 1);
ok(r.merged.length === 1, 'two identical voices merge at a threshold of exactly 1');
r = mergeSameVoices(segs(), voices(), 0.999);
ok(r.merged.length === 0 && r.segments.length === 3, 'a threshold above every similarity changes nothing');

// ---- who keeps the name
r = mergeSameVoices([S(0, 2, 'A'), S(2, 12, 'B')], new Map([['A', u(1, 0)], ['B', u(1, 0)]]), 0.6);
ok(r.merged[0].into === 'B' && r.merged[0].from === 'A', 'the person with more speech keeps the name, whatever the order');

// ---- speakers without a fingerprint are left alone
r = mergeSameVoices([S(0, 10, 'A'), S(10, 20, 'B'), S(20, 21, 'D')], new Map([['A', u(1, 0)], ['B', u(1, 0)]]), 0.6);
ok(r.segments.some((s) => s.speaker === 'D'), 'a speaker with no fingerprint (D) keeps its own name');
ok(r.merged.length === 1 && r.merged.every((m) => m.from !== 'D' && m.into !== 'D'), 'and is never merged into anyone');

// ---- segments are put in time order, and only touching stretches are joined
r = mergeSameVoices([S(5, 6, 'B'), S(0, 5, 'A')], new Map([['A', u(1, 0)], ['B', u(1, 0)]]), 0.6);
ok(r.segments.length === 1 && r.segments[0].start === 0 && r.segments[0].end === 6, 'out-of-order input is sorted before touching stretches are joined');
r = mergeSameVoices([S(0, 5, 'A'), S(6, 9, 'B')], new Map([['A', u(1, 0)], ['B', u(1, 0)]]), 0.6);
ok(r.segments.length === 2 && r.segments.every((s) => s.speaker === r.segments[0].speaker), 'a pause between two stretches of the same person keeps them as two segments');
const input = segs();
mergeSameVoices(input, voices(), 0.9);
ok(input[2].speaker === 'C' && input.length === 3, 'the input segments are not modified');
ok(mergeSameVoices([], new Map(), 0.6).segments.length === 0, 'no segments, no result');

// ---- centroidsOf: stretches whose fingerprint is missing are skipped
const samples = new Map([['A', [[1], [2]]], ['B', [[3]]], ['C', [[4]]]]);
const cents = centroidsOf(samples, [u(1, 0), u(0, 1), undefined, u(3, 4)]);
ok(cents.size === 2 && !cents.has('B'), 'a speaker whose only stretch has no fingerprint gets no centroid');
ok(Math.abs(cents.get('A')[0] - Math.SQRT1_2) < 1e-6 && Math.abs(cents.get('A')[1] - Math.SQRT1_2) < 1e-6, 'a centroid is the normalised sum of its stretches');
ok(Math.abs(Math.hypot(...cents.get('C')) - 1) < 1e-6, 'every centroid is a unit vector');
console.log(`\n${pass} checks passed`);
