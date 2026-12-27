// srs (src/insights/srs.js): an unknown rating counts as "good", the ladder stops at its top, and stored values are clamped.
import assert from 'node:assert/strict';
import { INTERVALS, rate, readSrs, dueIndexes } from '../src/insights/srs.js';

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };
const DAY = 86_400_000;
const now = 100 * DAY + 5; // inside day 100

eq(rate({}, 0, 'weird', now), { 0: [101, 0] }, 'an unknown rating on a new card counts as good: step 0, due in one day');
eq(rate({}, 3, 'easy', now), { 3: [103, 1] }, 'easy on a new card skips to step 1 (3 days)');
const top = INTERVALS.length - 1;
eq(rate({ 3: [100, top] }, 3, 'good', now), { 3: [100 + INTERVALS[top], top] }, 'good on the top step stays on the top step (80 days)');
eq(rate({ 3: [100, top] }, 3, 'easy', now), { 3: [100 + INTERVALS[top], top] }, 'easy on the top step stays on the top step');
eq(rate({ 3: [100, top] }, 3, 'again', now), { 3: [100, 0] }, 'again from the top drops to step 0 and is due today');
eq(rate({ 3: [100, 2] }, 3, 'easy', now), { 3: [100 + INTERVALS[4], 4] }, 'easy moves up two steps');

const before = { 1: [100, 1] };
rate(before, 1, 'good', now);
eq(before, { 1: [100, 1] }, 'rating never changes the object it was given');
eq(rate({ 1: [100, 1] }, 2, 'good', now), { 1: [100, 1], 2: [101, 0] }, 'rating one card leaves the others as they were');

eq(readSrs({ srs: { 1: [5, 99], 3: [2, -4] } }), { 1: [5, top], 3: [2, 0] }, 'stored steps are clamped into the ladder');
eq(readSrs({ srs: { 1000: [1, 1], x: [1, 1], 2: [1.5, 1] } }), {}, 'bad keys and non-whole days are dropped');
eq(readSrs({ srs: [1, 2] }), {}, 'an array instead of an object is ignored');
eq(readSrs(null), {}, 'missing progress gives an empty schedule');

eq(dueIndexes({ 0: [100, 0], 1: [101, 0], 2: [99, 1], 7: [50, 0] }, 3, now), [0, 2], 'cards due today or earlier come back in index order');
eq(dueIndexes({ 7: [50, 0] }, 3, now), [], 'a card beyond the current card count is not due');
eq(dueIndexes({}, 10, now), [], 'cards never rated are not due');

console.log(`\n${pass} checks passed`);
