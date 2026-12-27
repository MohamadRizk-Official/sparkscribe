// newRun and summary (src/insights/quiz-engine.js): which questions a run contains, its kind, and option order.
import assert from 'node:assert/strict';
import { newRun, summary, answer, advance, correctCount, answeredCount } from '../src/insights/quiz-engine.js';

let pass = 0;
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

const qs = [
  { type: 'multiple_choice', options: ['a', 'b', 'c'], answer: 'a' },
  { type: 'true_false', options: ['True', 'False'], answer: 'True' },
  { type: 'short_answer', answer: 'x' },
];

eq(newRun(qs).items.map((i) => i.qi), [0, 1, 2], 'a full run has every question in order');
eq(newRun(qs).kind, 'full', 'a run with no filter is a full run');
eq(newRun(qs, { only: [2, 0] }).items.map((i) => i.qi), [2, 0], 'retaking chosen questions keeps the order given');
eq(newRun(qs, { only: [2, 0] }).kind, 'missed', 'a run of chosen questions is a "missed" run');
eq(newRun(qs, { only: [99, 1] }).items.map((i) => i.qi), [1], 'an index with no question is dropped');
eq(newRun(qs, { only: [] }).items.length, 3, 'an empty filter means the full quiz, not an empty run');
eq(newRun(qs, { kind: 'focus', only: [0] }).kind, 'focus', 'an explicit kind wins');
eq(newRun([]).items, [], 'no questions give no items');

const plain = newRun(qs);
eq(plain.items.map((i) => i.order), [[0, 1, 2], [0, 1], []], 'without shuffling, options keep their natural order');
eq(plain.items[2].order, [], 'a short answer question has no options to order');

for (let k = 0; k < 20; k++) {
  const r = newRun(qs, { shuffle: true });
  assert.deepEqual([...r.items[0].order].sort(), [0, 1, 2]);
  assert.deepEqual(r.items[1].order, [0, 1]);
}
pass++; console.log('ok - shuffling reorders multiple choice only, always keeping every option; True / False keep their order');

eq(summary(newRun([])), { strong: [], missed: [], score: 0, total: 0 }, 'an empty run summarises to zero of zero');
const run = newRun(qs);
eq(summary(run), { strong: [], missed: [0, 1, 2], score: 0, total: 3 }, 'unanswered questions count as missed');
answer(run, qs, 'a');
assert.equal(correctCount(run), 1); assert.equal(answeredCount(run), 1); pass++; console.log('ok - one right answer counts as one answered and one correct');
eq([advance(run), advance(run), advance(run)], [false, false, true], 'advance reports true only when it reaches the end of the last item');
assert.equal(run.done, true); pass++; console.log('ok - the run is marked done after the last item');
eq(summary(run).strong, [0], 'the answered question is strong in the summary');

console.log(`\n${pass} checks passed`);
