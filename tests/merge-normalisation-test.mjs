// mergeOverlap (engine/merge.js): how words are compared at the seam (case, punctuation, accents), the maxWords limit and the trimming of the outputs.
import assert from 'node:assert/strict';
import { mergeOverlap } from '../src/engine/merge.js';

let pass = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); pass++; console.log('ok -', m); };

eq(mergeOverlap('we met on Monday morning', 'Monday, morning we agreed'), { a: 'we met on Monday morning', b: 'we agreed', removed: 2 }, 'case and punctuation do not stop a repeated pair from matching');
eq(mergeOverlap('  see you tomorrow ', '  you tomorrow at noon  ').removed, 2, 'surrounding whitespace is ignored when matching');
eq(mergeOverlap('see you tomorrow', 'you tomorrow at noon').b, 'at noon', 'the repeated words are dropped from the start of B');
eq(mergeOverlap('see you tomorrow', 'you tomorrow at noon').a, 'see you tomorrow', 'A is kept whole');
eq(mergeOverlap('it was fine', 'a different start'), { a: 'it was fine', b: 'a different start', removed: 0 }, 'no shared words: both sides are returned unchanged');
eq(mergeOverlap('', 'hello there'), { a: '', b: 'hello there', removed: 0 }, 'an empty A leaves B alone');
eq(mergeOverlap('hello there', '   '), { a: 'hello there', b: '', removed: 0 }, 'a blank B leaves A alone');
eq(mergeOverlap('go to a', 'a store').removed, 0, 'a single short repeated word (one letter) is not treated as an overlap');
eq(mergeOverlap('we need the budget', 'budget numbers are in').removed, 1, 'a single repeated word of four letters or more is an overlap');
eq(mergeOverlap('one two three four five six', 'three four five six seven', 2).removed, 0, 'maxWords limits how long an overlap can be found');
eq(mergeOverlap('one two three four five six', 'five six seven', 2).removed, 2, '…but a shorter overlap within the limit is still found');
eq(mergeOverlap('café au lait', 'CAFÉ au lait bien').removed, 3, 'accented letters compare equal regardless of case');
eq(mergeOverlap('the budg', 'budget is due').a, 'the', 'a word cut off at the seam is dropped from A when B has the whole word');
eq(mergeOverlap('the budg', 'budget is due').b, 'budget is due', '…and B keeps the whole word');
console.log(`\n${pass} checks passed`);
