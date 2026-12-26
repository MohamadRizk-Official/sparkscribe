// mergeOverlap (src/engine/merge.js): joining two chunk transcripts whose audio overlapped.
import assert from 'node:assert/strict';
import { mergeOverlap } from '../src/engine/merge.js';

let pass = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); pass++; console.log('ok -', msg); };

eq(mergeOverlap('we met at the office', 'the office on friday'), { a: 'we met at the office', b: 'on friday', removed: 2 }, 'a repeated two-word tail is removed from B');
eq(mergeOverlap('the budg', 'budget is high'), { a: 'the', b: 'budget is high', removed: 1 }, 'a word cut off at the boundary is dropped from A');
eq(mergeOverlap('', 'x y'), { a: '', b: 'x y', removed: 0 }, 'an empty A leaves B alone');
eq(mergeOverlap('x y', '   '), { a: 'x y', b: '', removed: 0 }, 'a blank B leaves A alone');
eq(mergeOverlap('a b c', 'd e f'), { a: 'a b c', b: 'd e f', removed: 0 }, 'no overlap removes nothing');
eq(mergeOverlap('go to it', 'it now'), { a: 'go to it', b: 'it now', removed: 0 }, 'a single short word match is not trusted');
eq(mergeOverlap('see the report', 'Report, then more').removed, 1, 'a single long word match counts, ignoring case and punctuation');
eq(mergeOverlap('one two three four five', 'one two three four five six').removed, 5, 'the longest overlap wins');
eq(mergeOverlap('alpha bravo charlie delta echo', 'alpha bravo charlie delta foxtrot golf').removed, 5, 'one mismatched word is tolerated in an overlap of four or more');
eq(mergeOverlap('alpha bravo charlie delta echo', 'alpha bravo xray yankee foxtrot golf').removed, 0, 'two mismatched words are not an overlap');
eq(mergeOverlap('one two three four five', 'two three four five six', 12).removed, 4, 'a four-word overlap with an exact match is removed');
eq(mergeOverlap('a b c d e f', 'a b c d e f g', 3).removed, 0, 'maxWords limits how far back to look');

console.log(`\n${pass} checks passed`);
