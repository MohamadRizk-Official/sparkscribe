// Stored segment shapes and their return trip (src/lib/segments.js): toStoredSegments, segmentsToStored, segmentsFromRow.
import assert from 'node:assert/strict';
import { toStoredSegments, segmentsToStored, segmentsFromRow } from '../src/lib/segments.js';

let pass = 0;
const same = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

same(toStoredSegments([{ speaker: 's1', start: 1.234, end: 2.567, text: 'hi' }], (x) => (x === 's1' ? 'Ann' : x), (x) => x),
  [{ s: 1.23, e: 2.57, sp: 'Ann', t: 'hi', o: 's1' }], 'times round to 2 decimals and a renamed speaker keeps its original label');
same(toStoredSegments([{ speaker: 'B', start: 0, end: 1, text: 'x' }], (x) => x, (x) => x),
  [{ s: 0, e: 1, sp: 'B', t: 'x' }], 'an unchanged label stores no "o"');
same(toStoredSegments([{ speaker: 'B', start: 0, end: 1, text: 'x' }], (x) => x),
  [{ s: 0, e: 1, sp: 'B', t: 'x' }], 'origOf is optional');
same(toStoredSegments([], (x) => x), [], 'no lines gives no segments');
same(segmentsToStored([{ start: 1, end: 2, speaker: 'Ann', text: 'hi', orig: 'Speaker 1' }, { start: 1, end: 2, speaker: 'B', text: 'x', orig: 'B' }]),
  [{ s: 1, e: 2, sp: 'Ann', t: 'hi', o: 'Speaker 1' }, { s: 1, e: 2, sp: 'B', t: 'x' }], 'saved-page segments keep orig only when it differs');

const stored = [{ s: 1, e: 2.5, sp: 'Ann', t: 'hello', o: 'Speaker 1' }, { s: 3, e: 4, sp: 'Bo', t: 'bye' }];
const back = segmentsFromRow({ segments: stored });
assert.equal(back.coarse, false); pass++; console.log('ok - rows with stored segments are not coarse');
same(back.segments.map((x) => [x.id, x.speaker, x.orig]), [[0, 'Ann', 'Speaker 1'], [1, 'Bo', 'Bo']], 'ids are line numbers and orig falls back to the speaker');
same(segmentsToStored(back.segments), stored, 'stored -> row -> stored is lossless');

const bad = segmentsFromRow({ segments: [{ s: 1, e: 2, sp: 'A', t: ' hi ' }, { bad: 1 }, null] });
same(bad.segments.map((x) => x.text), ['hi'], 'entries without text are dropped and text is trimmed');
same(segmentsFromRow({ segments: [{ s: 5, t: 'x' }] }).segments[0].end, 5, 'a missing end falls back to the start');
same(segmentsFromRow({ segments: [{ s: 5, e: 6, t: 'x' }] }).segments[0].speaker, 'Unknown', 'a missing speaker is Unknown');

const coarse = segmentsFromRow({ transcript_text: '[0:00] Speaker 1:\nhello\nworld\n\n[0:10] Speaker 2:\nbye', duration_seconds: 30 });
assert.equal(coarse.coarse, true); pass++; console.log('ok - text-only rows are coarse');
same(coarse.segments.map((x) => [x.start, x.end, x.speaker, x.text]), [[0, 10, 'Speaker 1', 'hello world'], [10, 30, 'Speaker 2', 'bye']],
  'paragraphs end where the next begins and the last ends at the duration');
same(segmentsFromRow(null), { segments: [], coarse: true }, 'a missing row gives no segments');

console.log(`\n${pass} checks passed`);
